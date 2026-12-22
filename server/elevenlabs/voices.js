const { isChinese } = require('../llm/chineseScript');

// Two Korean voices (Anna Kim, KKC HQ) read Korean and most other languages.
const DEFAULT_VOICE_IDS = ["uyVNoMrnUku1dZyVEXwD", "PDoCXqBQFGsvfO0hNkEs"];

const DEFAULT_MODEL_ID = "eleven_multilingual_v2";
// Flash v2.5 takes language_code, so it can be pinned to one language, and it
// speaks Vietnamese, which Multilingual v2 can't.
const FLASH_MODEL_ID = "eleven_flash_v2_5";

// Languages read by native voices from the ElevenLabs voice library instead of
// the Korean pair (checked Dec 2026 by listening tests on every analysis
// language; the others read cleanly with the Korean pair):
// - Vietnamese: Multilingual v2 doesn't support it, so the Korean voices read
//   it with no tones.
// - Chinese: the first Korean voice often drifts into Cantonese or adds
//   particles that aren't in the text, even with the model pinned to Mandarin.
// `tag` is stored with each clip. Audio stored without the current tag was
// made with the old voices and is remade the next time it's played; bump the
// tag when a language's voices change.
const LANGUAGE_VOICES = {
  vi: {
    tag: "vi-native-1",
    languageCode: "vi",
    voiceIds: ["MfXXiGR0HCVHHuMqcUJM", "eZ248pfac00g3092s7h8"] // Thuy Duong, Huy Le (Northern)
  },
  zh: {
    tag: "zh-native-1",
    languageCode: "zh",
    voiceIds: ["Iqi0ix5WGtiSXX9VDZB4", "bZtjnyJAFD0Cp3lfNG5g"] // Helen Sun, Lan Chen (Mainland)
  },
  "zh-TW": {
    tag: "zh-TW-native-1",
    languageCode: "zh",
    voiceIds: ["1AKkSX7KMPHIWuz76m0n", "jEEldhZPwU4gikRKvJJz"] // Tiffy, Andrew Lo (Taiwan)
  }
};

const voiceSetFor = (language) => (
  LANGUAGE_VOICES[language] || (isChinese(language) ? LANGUAGE_VOICES.zh : null)
);

const voicesFor = (language) => voiceSetFor(language)?.voiceIds || DEFAULT_VOICE_IDS;

// Marks audio made with a language's current voices (null for languages read
// by the Korean pair, whose audio never needs remaking).
const audioVoiceTag = (language) => voiceSetFor(language)?.tag || null;

// True when stored audio was made before this language got its own voices.
const needsNewVoices = (language, storedTag) => {
  const tag = audioVoiceTag(language);
  return !!tag && storedTag !== tag;
};

const getTtsModel = (language) => {
  const set = voiceSetFor(language);
  return set
    ? { model_id: FLASH_MODEL_ID, language_code: set.languageCode }
    : { model_id: DEFAULT_MODEL_ID };
};

module.exports = {
  DEFAULT_MODEL_ID,
  DEFAULT_VOICE_IDS,
  FLASH_MODEL_ID,
  LANGUAGE_VOICES,
  audioVoiceTag,
  getTtsModel,
  needsNewVoices,
  voicesFor
};
