const { audioVoiceTag, getPresignedUrl, needsNewVoices } = require('../elevenlabs/generateSpeech');

const getAudioFieldNames = (variant = 'normal') => (
  variant === 'slow'
    ? { voice1: 'voice1SlowKey', voice2: 'voice2SlowKey' }
    : { voice1: 'voice1Key', voice2: 'voice2Key' }
);

const hasAudioForVariant = (sentence, variant = 'normal') => {
  if (!sentence) return false;
  const fields = getAudioFieldNames(variant);
  return !!(sentence[fields.voice1] && sentence[fields.voice2]);
};

// Particles whose kana spelling differs from their pronunciation.
// TTS reads the kana literally (は -> "ha", へ -> "he"), so swap in the
// spoken form when the analysis marks the component as a particle.
const toSpokenJapaneseParticle = (text) => {
  if (text === 'へ') return 'え';
  if (typeof text === 'string' && text.endsWith('は')) {
    // は, では, には, とは, からは, ... -> わ
    return `${text.slice(0, -1)}わ`;
  }
  return text;
};

const isParticleComponent = (component) => (
  /particle/i.test(component?.type || '') || component?.isParticle === true
);

/**
 * Build the text sent to TTS for a Japanese sentence from its component
 * readings, keeping punctuation/spacing from the original text and speaking
 * particles like は/へ as わ/え. Returns null when the components can't be
 * aligned with the original text, so callers can fall back.
 */
const buildJapaneseTtsText = (analysis, originalText) => {
  const components = analysis?.components;
  if (!Array.isArray(components) || components.length === 0 || typeof originalText !== 'string') {
    return null;
  }

  let cursor = 0;
  let output = '';
  let changed = false;

  for (const component of components) {
    const text = component?.text;
    if (typeof text !== 'string' || text.length === 0) {
      return null;
    }
    const index = originalText.indexOf(text, cursor);
    if (index === -1) {
      return null;
    }
    // Keep whatever sits between components (punctuation, spaces).
    output += originalText.slice(cursor, index);

    let spoken = component.reading || text;
    if (isParticleComponent(component)) {
      const particleSpoken = toSpokenJapaneseParticle(spoken);
      if (particleSpoken !== spoken) {
        changed = true;
        spoken = particleSpoken;
      }
    }
    output += spoken;
    cursor = index + text.length;
  }

  // Only override the existing reading when we actually fixed a particle;
  // otherwise keep the previous behaviour exactly.
  if (!changed) {
    return null;
  }

  return output + originalText.slice(cursor);
};

const getJapaneseTextToRead = (analysis, originalText) => (
  buildJapaneseTtsText(analysis, originalText)
    ?? analysis?.sentence?.reading
    ?? originalText
);

const getSentenceTextToRead = (sentence) => (
  sentence?.originalLanguage === 'ja'
    ? getJapaneseTextToRead(sentence?.analysis, sentence?.text)
    : sentence?.text
);

const refreshSentenceAudioUrls = async (db, sentence, variant = 'normal') => {
  const fields = getAudioFieldNames(variant);
  const voice1Ref = sentence?.[fields.voice1];
  const voice2Ref = sentence?.[fields.voice2];

  if (!voice1Ref || !voice2Ref) {
    return null;
  }

  const [voice1, voice2] = await Promise.all([
    getPresignedUrl(voice1Ref),
    getPresignedUrl(voice2Ref)
  ]);

  await db.collection('sentences').updateOne(
    { sentenceId: sentence.sentenceId },
    {
      $set: {
        [fields.voice1]: voice1,
        [fields.voice2]: voice2,
        ...(variant === 'normal' ? { dateAudioGenerated: new Date() } : {})
      }
    }
  );

  return { voice1, voice2 };
};

// `lost: true` marks audio that existed but whose files are gone (e.g. the old
// AWS bucket), so the next generation of it doesn't count against a quota.
const clearSentenceAudioVariant = async (db, sentenceId, variant = 'normal', { lost = false } = {}) => {
  const fields = getAudioFieldNames(variant);
  await db.collection('sentences').updateOne(
    { sentenceId },
    {
      $set: {
        [fields.voice1]: null,
        [fields.voice2]: null,
        ...(variant === 'normal' ? { dateAudioGenerated: null } : {}),
        ...(lost && variant === 'normal' ? { audioLostAt: new Date() } : {})
      }
    }
  );
};

// Audio made before the sentence's language got its own voices (Vietnamese
// and Chinese, see LANGUAGE_VOICES) is out of date.
const hasOldVoices = (sentence) => (
  !!sentence && needsNewVoices(sentence.originalLanguage, sentence.audioVoice)
);

// What a page gets to play straight away. Out-of-date audio is left out, so
// the player asks for new audio (generate-audio remakes it, free) instead of
// playing the old voices from a still-valid link.
const withoutOldVoiceAudio = (sentence) => (
  hasOldVoices(sentence)
    ? { ...sentence, voice1Key: null, voice2Key: null, voice1SlowKey: null, voice2SlowKey: null }
    : sentence
);

// Drops both speeds of out-of-date audio so it's made again with the right
// voices. audioLostAt makes that remake free, like audio lost in the AWS move.
const clearOldVoiceAudio = async (db, sentence) => {
  const cleared = {
    voice1Key: null,
    voice2Key: null,
    voice1SlowKey: null,
    voice2SlowKey: null,
    dateAudioGenerated: null
  };
  const audioLostAt = new Date();
  await db.collection('sentences').updateOne(
    { sentenceId: sentence.sentenceId },
    { $set: { ...cleared, audioLostAt } }
  );
  Object.assign(sentence, cleared, { audioLostAt });
};

const findMatchingSentenceWithAudio = async (db, sentence, variant = 'normal') => {
  const fields = getAudioFieldNames(variant);
  const tag = audioVoiceTag(sentence.originalLanguage);

  return db.collection('sentences').findOne({
    sentenceId: { $ne: sentence.sentenceId },
    text: sentence.text,
    originalLanguage: sentence.originalLanguage,
    translationLanguage: sentence.translationLanguage,
    [fields.voice1]: { $ne: null },
    [fields.voice2]: { $ne: null },
    ...(tag ? { audioVoice: tag } : {})
  });
};

const copySentenceAudioFromSource = async (db, targetSentenceId, sourceSentence, variant = 'normal') => {
  const fields = getAudioFieldNames(variant);
  const update = {
    [fields.voice1]: sourceSentence[fields.voice1],
    [fields.voice2]: sourceSentence[fields.voice2]
  };

  if (variant === 'normal' && sourceSentence.dateAudioGenerated) {
    update.dateAudioGenerated = sourceSentence.dateAudioGenerated;
  }
  if (sourceSentence.audioVoice) {
    update.audioVoice = sourceSentence.audioVoice;
  }

  await db.collection('sentences').updateOne(
    { sentenceId: targetSentenceId },
    { $set: update }
  );
};

// Missing files are expected after the move off AWS; keep those logs short.
const logRefreshError = (what, error) => {
  if (error?.code === 'AUDIO_NOT_FOUND') {
    console.log(`Audio missing, will regenerate: ${what}`);
  } else {
    console.error(`Error refreshing ${what}:`, error);
  }
};

const resolveSentenceAudio = async (db, sentence, variant = 'normal') => {
  if (!sentence) {
    return null;
  }

  if (hasOldVoices(sentence) && (hasAudioForVariant(sentence, 'normal') || hasAudioForVariant(sentence, 'slow'))) {
    await clearOldVoiceAudio(db, sentence);
  }

  if (hasAudioForVariant(sentence, variant)) {
    try {
      const refreshed = await refreshSentenceAudioUrls(db, sentence, variant);
      if (refreshed) {
        return refreshed;
      }
    } catch (error) {
      logRefreshError(`${variant} audio for sentence ${sentence.sentenceId}`, error);
      await clearSentenceAudioVariant(db, sentence.sentenceId, variant, { lost: true });
      sentence.audioLostAt = sentence.audioLostAt || new Date();
    }
  }

  const matchingSentence = await findMatchingSentenceWithAudio(db, sentence, variant);
  if (!matchingSentence) {
    return null;
  }

  try {
    const refreshedMatch = await refreshSentenceAudioUrls(db, matchingSentence, variant);
    if (!refreshedMatch) {
      return null;
    }

    const fields = getAudioFieldNames(variant);
    const sourceWithFreshUrls = {
      ...matchingSentence,
      [fields.voice1]: refreshedMatch.voice1,
      [fields.voice2]: refreshedMatch.voice2
    };

    await copySentenceAudioFromSource(db, sentence.sentenceId, sourceWithFreshUrls, variant);
    return refreshedMatch;
  } catch (error) {
    logRefreshError(`${variant} audio from sentence ${matchingSentence.sentenceId}`, error);
    await clearSentenceAudioVariant(db, matchingSentence.sentenceId, variant, { lost: true });
    return null;
  }
};

module.exports = {
  clearOldVoiceAudio,
  clearSentenceAudioVariant,
  copySentenceAudioFromSource,
  findMatchingSentenceWithAudio,
  getJapaneseTextToRead,
  getSentenceTextToRead,
  hasOldVoices,
  toSpokenJapaneseParticle,
  hasAudioForVariant,
  withoutOldVoiceAudio,
  refreshSentenceAudioUrls,
  resolveSentenceAudio
};
