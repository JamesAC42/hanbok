// Speech for graded sentences, cached in the audio bucket by a hash of the
// text so replaying (or another learner getting the same sentence) is free.
const crypto = require('crypto');
const client = require('../elevenlabs/client');
const { getTtsModel, DEFAULT_VOICE_IDS } = require('../elevenlabs/generateSpeech');
const { getAudioUrl, objectExists, putAudio } = require('../lib/storage');

const streamToBuffer = async (stream) => {
    const chunks = [];
    for await (const chunk of stream) chunks.push(Buffer.from(chunk));
    return Buffer.concat(chunks);
};

const speakText = async (text, language, { voiceId = DEFAULT_VOICE_IDS[0] } = {}) => {
    const clean = String(text || '').trim().slice(0, 400);
    if (!clean) throw new Error('No text');
    const hash = crypto.createHash('sha1').update(`${language}|${voiceId}|${clean}`).digest('hex');
    const key = `audio/compose/${hash}.mp3`;
    if (!(await objectExists(key))) {
        const stream = await client.textToSpeech.convert(voiceId, {
            output_format: 'mp3_44100_128',
            text: clean,
            ...getTtsModel(language),
        });
        await putAudio(key, await streamToBuffer(stream));
    }
    return getAudioUrl(key);
};

module.exports = { speakText };
