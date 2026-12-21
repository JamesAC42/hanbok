const test = require('node:test');
const assert = require('node:assert');
const path = require('path');

// Fake ElevenLabs client and audio bucket, put in the require cache before the
// speech module loads so no network or API key is needed.
const calls = [];
let missingVoices = new Set();
const fakeClient = {
    textToSpeech: {
        convert: async (voiceId, body) => {
            calls.push({ voiceId, body });
            if (missingVoices.has(voiceId)) {
                const error = new Error('Status code: 404');
                error.statusCode = 404;
                error.body = {};
                throw error;
            }
            return (async function* () { yield Buffer.from(`mp3:${voiceId}`); })();
        }
    }
};
const stored = new Map();
const fakeStorage = {
    putAudio: async (key, buffer) => { stored.set(key, buffer); },
    getAudioUrl: async (key) => `https://audio.test/${key}?signed=1`,
    keyFromRef: (ref) => String(ref).replace(/^https:\/\/audio\.test\//, '').split('?')[0],
    objectExists: async () => true,
    isLegacyAwsUrl: () => false
};
const stub = (relative, exports) => {
    const file = require.resolve(path.join(__dirname, relative));
    require.cache[file] = { id: file, filename: file, loaded: true, exports };
};
stub('../elevenlabs/client', fakeClient);
stub('../lib/storage', fakeStorage);

const voices = require('../elevenlabs/voices');
const { generateSpeech } = require('../elevenlabs/generateSpeech');
const { resolveSentenceAudio, hasOldVoices, withoutOldVoiceAudio } = require('../utils/sentenceAudio');

const KOREAN_PAIR = ['uyVNoMrnUku1dZyVEXwD', 'PDoCXqBQFGsvfO0hNkEs'];

test('Vietnamese and Chinese get native voices and a model pinned to the language', () => {
    assert.deepStrictEqual(voices.getTtsModel('vi'), { model_id: 'eleven_flash_v2_5', language_code: 'vi' });
    assert.deepStrictEqual(voices.getTtsModel('zh'), { model_id: 'eleven_flash_v2_5', language_code: 'zh' });
    assert.deepStrictEqual(voices.getTtsModel('zh-TW'), { model_id: 'eleven_flash_v2_5', language_code: 'zh' });
    for (const lang of ['vi', 'zh', 'zh-TW']) {
        const ids = voices.voicesFor(lang);
        assert.strictEqual(ids.length, 2);
        assert.ok(ids.every((id) => !KOREAN_PAIR.includes(id)), `${lang} should not use the Korean voices`);
    }
    assert.notDeepStrictEqual(voices.voicesFor('zh'), voices.voicesFor('zh-TW'));
});

test('every other analysis language keeps the Korean pair and Multilingual v2', () => {
    for (const lang of ['ko', 'ja', 'es', 'it', 'fr', 'de', 'nl', 'ru', 'tr', 'en', 'id', 'hi', null]) {
        assert.deepStrictEqual(voices.voicesFor(lang), KOREAN_PAIR);
        assert.deepStrictEqual(voices.getTtsModel(lang), { model_id: 'eleven_multilingual_v2' });
        assert.strictEqual(voices.audioVoiceTag(lang), null);
        assert.strictEqual(voices.needsNewVoices(lang, undefined), false);
    }
});

test('audio without the current voice tag needs remaking, only for languages with their own voices', () => {
    assert.strictEqual(voices.needsNewVoices('vi', undefined), true);
    // Chinese word audio records used to carry the old model id in ttsModel.
    assert.strictEqual(voices.needsNewVoices('zh', 'eleven_turbo_v2_5'), true);
    assert.strictEqual(voices.needsNewVoices('zh', voices.audioVoiceTag('zh')), false);
    assert.strictEqual(voices.needsNewVoices('zh-TW', voices.audioVoiceTag('zh')), true);
    assert.strictEqual(hasOldVoices({ originalLanguage: 'vi', voice1Key: 'a', voice2Key: 'b' }), true);
    assert.strictEqual(hasOldVoices({ originalLanguage: 'ko', voice1Key: 'a', voice2Key: 'b' }), false);
});

test('generateSpeech reads Vietnamese with the Vietnamese voices and tags the clips', async () => {
    calls.length = 0;
    const result = await generateSpeech('Hôm nay trời đẹp.', { language: 'vi' });
    assert.deepStrictEqual(calls.map((c) => c.voiceId), voices.voicesFor('vi'));
    for (const { body } of calls) {
        assert.strictEqual(body.model_id, 'eleven_flash_v2_5');
        assert.strictEqual(body.language_code, 'vi');
    }
    assert.strictEqual(result.voiceTag, 'vi-native-1');
    assert.ok(result.keys.voice1.startsWith(`audio/${voices.voicesFor('vi')[0]}/`));
});

test('generateSpeech leaves Korean exactly as before', async () => {
    calls.length = 0;
    const result = await generateSpeech('안녕하세요', { language: 'ko' });
    assert.deepStrictEqual(calls.map((c) => c.voiceId), KOREAN_PAIR);
    assert.strictEqual(calls[0].body.model_id, 'eleven_multilingual_v2');
    assert.strictEqual(calls[0].body.language_code, undefined);
    assert.strictEqual(result.voiceTag, null);
});

test('a library voice that was taken down falls back to the Korean voice in its slot', async () => {
    calls.length = 0;
    const [first] = voices.voicesFor('zh');
    missingVoices = new Set([first]);
    try {
        const result = await generateSpeech('谢谢', { language: 'zh' });
        assert.ok(result.keys.voice1.startsWith(`audio/${KOREAN_PAIR[0]}/`));
        assert.ok(result.keys.voice2.startsWith(`audio/${voices.voicesFor('zh')[1]}/`));
        const retry = calls.find((c) => c.voiceId === KOREAN_PAIR[0]);
        assert.strictEqual(retry.body.language_code, 'zh');
    } finally {
        missingVoices = new Set();
    }
});

const fakeDb = (docs) => {
    const updates = [];
    const queries = [];
    return {
        updates,
        queries,
        collection: () => ({
            findOne: async (query) => {
                queries.push(query);
                return docs.find((d) => d.sentenceId !== query.sentenceId?.$ne
                    && d.text === query.text
                    && (!query.audioVoice || d.audioVoice === query.audioVoice)
                    && d.voice1Key && d.voice2Key) || null;
            },
            updateOne: async (filter, update) => { updates.push({ filter, update }); }
        })
    };
};

test('old Korean-voice audio on a Vietnamese sentence is dropped, marked free to remake, and not copied from twins', async () => {
    const sentence = { sentenceId: 1, text: 'Xin chào', originalLanguage: 'vi', translationLanguage: 'en', voice1Key: 'audio/old1/a.mp3', voice2Key: 'audio/old2/b.mp3', voice1SlowKey: 'audio/old1/s.mp3', voice2SlowKey: 'audio/old2/t.mp3' };
    const twin = { sentenceId: 2, text: 'Xin chào', originalLanguage: 'vi', translationLanguage: 'en', voice1Key: 'audio/old1/c.mp3', voice2Key: 'audio/old2/d.mp3' };
    const db = fakeDb([twin]);
    const audio = await resolveSentenceAudio(db, sentence, 'normal');
    assert.strictEqual(audio, null);
    const clear = db.updates[0].update.$set;
    assert.strictEqual(clear.voice1Key, null);
    assert.strictEqual(clear.voice2SlowKey, null);
    assert.ok(clear.audioLostAt instanceof Date);
    assert.strictEqual(sentence.voice1Key, null);
    assert.ok(sentence.audioLostAt);
    assert.strictEqual(db.queries[0].audioVoice, 'vi-native-1');
});

test('Vietnamese audio made with the new voices is reused, and Korean audio is never touched', async () => {
    const current = { sentenceId: 3, text: 'Cảm ơn', originalLanguage: 'vi', audioVoice: 'vi-native-1', voice1Key: 'audio/v1/a.mp3', voice2Key: 'audio/v2/b.mp3' };
    const db = fakeDb([]);
    const audio = await resolveSentenceAudio(db, current, 'normal');
    assert.ok(audio.voice1.includes('audio/v1/a.mp3'));
    assert.ok(!db.updates.some((u) => u.update.$set.audioLostAt));

    const korean = { sentenceId: 4, text: '감사합니다', originalLanguage: 'ko', voice1Key: 'audio/k1/a.mp3', voice2Key: 'audio/k2/b.mp3' };
    const db2 = fakeDb([]);
    const audio2 = await resolveSentenceAudio(db2, korean, 'normal');
    assert.ok(audio2.voice1.includes('audio/k1/a.mp3'));
    assert.ok(!db2.updates.some((u) => u.update.$set.audioLostAt));
});

test('pages are not handed old-voice links, so the player asks for new audio', () => {
    const old = { sentenceId: 5, originalLanguage: 'zh', voice1Key: 'https://audio.test/audio/x/a.mp3', voice2Key: 'b', voice1SlowKey: 'c', voice2SlowKey: 'd' };
    const shown = withoutOldVoiceAudio(old);
    assert.deepStrictEqual([shown.voice1Key, shown.voice2Key, shown.voice1SlowKey, shown.voice2SlowKey], [null, null, null, null]);
    assert.strictEqual(old.voice1Key, 'https://audio.test/audio/x/a.mp3');
    const fresh = { ...old, audioVoice: 'zh-native-1' };
    assert.strictEqual(withoutOldVoiceAudio(fresh), fresh);
    const korean = { ...old, originalLanguage: 'ko' };
    assert.strictEqual(withoutOldVoiceAudio(korean), korean);
});
