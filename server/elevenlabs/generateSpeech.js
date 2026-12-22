const client = require('./client');
const { getAudioUrl, keyFromRef, objectExists, putAudio } = require('../lib/storage');
const {
  DEFAULT_VOICE_IDS,
  LANGUAGE_VOICES,
  audioVoiceTag,
  getTtsModel,
  needsNewVoices,
  voicesFor
} = require('./voices');

// Helper function to convert stream to buffer
const streamToBuffer = async (stream) => {
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
};

// A library voice can be taken down by its owner. Rather than lose audio for a
// whole language, fall back to the Korean voice in the same slot (same model,
// still pinned to the language) and say so in the log.
const isMissingVoice = (error) => (
  error?.statusCode === 404 || /voice_not_found/.test(JSON.stringify(error?.body || ''))
);

const withVoiceFallback = async (voiceId, index, makeAudio) => {
  try {
    return { voiceId, result: await makeAudio(voiceId) };
  } catch (error) {
    const fallback = DEFAULT_VOICE_IDS[index] || DEFAULT_VOICE_IDS[0];
    if (voiceId === fallback || !isMissingVoice(error)) throw error;
    console.error(`ElevenLabs voice ${voiceId} is unavailable, using ${fallback} instead`);
    return { voiceId: fallback, result: await makeAudio(fallback) };
  }
};

const generateSpeech = async (text, options = {}) => {
  const {
    speed = 1,
    language = null,
    voiceIds = voicesFor(language)
  } = options;
  const model = getTtsModel(language);

  try {
    console.log("Text being sent to ElevenLabs:", text, "speed:", speed, "model:", model.model_id);

    const timestamp = Date.now();
    const made = await Promise.all(
      voiceIds.map((voiceId, index) =>
        withVoiceFallback(voiceId, index, (id) =>
          client.textToSpeech.convert(id, {
            output_format: "mp3_44100_128",
            text,
            ...model,
            voice_settings: { speed }
          })
        )
      )
    );

    const audioBuffers = await Promise.all(made.map(({ result }) => streamToBuffer(result)));

    const audioKeys = made.map(({ voiceId }, index) => ({
      key: `audio/${voiceId}/speech${index + 1}_${timestamp}_s${speed}.mp3`,
      voiceId
    }));

    await Promise.all(
      audioBuffers.map((buffer, index) => putAudio(audioKeys[index].key, buffer))
    );

    const signedUrls = await Promise.all(audioKeys.map(({ key }) => getAudioUrl(key)));

    const result = {
      voice1: signedUrls[0],
      voice2: signedUrls[1],
      voiceTag: audioVoiceTag(language),
      keys: {
        voice1: audioKeys[0].key,
        voice2: audioKeys[1].key
      }
    };

    return result;

  } catch (error) {
    console.error("Error:", error);
    if (error.response) {
      console.error("Error Response Data:", error.response.data);
    }
    throw error;
  }
}

// Fresh playable link for a stored audio reference (bare key or any old URL).
// Throws when the object isn't in the bucket (e.g. audio that lived on the old
// AWS account), so callers fall back to regenerating it.
const getPresignedUrl = async (ref) => {
  const key = keyFromRef(ref);
  if (!key) throw new Error(`Invalid audio reference: ${ref}`);
  if (!(await objectExists(key))) {
    const error = new Error(`Audio object not found: ${key}`);
    error.code = 'AUDIO_NOT_FOUND';
    throw error;
  }
  return getAudioUrl(key);
};

// Speech with per-character timings, for play-along and shadowing.
// Returns { key, alignment } after storing the mp3 in the audio bucket.
const generateTimedSpeech = async (text, { language = null, voiceId = voicesFor(language)[0], keyPrefix = 'audio/timed' } = {}) => {
  const model = getTtsModel(language);
  const made = await withVoiceFallback(voiceId, 0, (id) => client.textToSpeech.convertWithTimestamps(id, {
    output_format: "mp3_44100_128",
    text,
    ...model
  }));
  const result = made.result;
  if (!result?.audio_base64 || !result.alignment) throw new Error('ElevenLabs returned no timed audio');
  const key = `${keyPrefix}/${made.voiceId}/${Date.now()}.mp3`;
  await putAudio(key, Buffer.from(result.audio_base64, 'base64'));
  return { key, voiceId: made.voiceId, voiceTag: audioVoiceTag(language), alignment: result.alignment };
};

module.exports = {
  DEFAULT_VOICE_IDS,
  LANGUAGE_VOICES,
  audioVoiceTag,
  getTtsModel,
  needsNewVoices,
  voicesFor,
  generateSpeech,
  generateTimedSpeech,
  getPresignedUrl
};
