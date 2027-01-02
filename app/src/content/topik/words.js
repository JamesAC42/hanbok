// TOPIK word lists (/topik-words/level-<n>). words-<n>.json holds the topics of one
// level, 20 words each: { ko, en, ex, exEn }. Twenty is also the most a signed-out
// visitor's "Save these words" can carry (lib/pendingSaves), so keep topics at 20.
import one from './words-1.json';
import two from './words-2.json';
import three from './words-3.json';
import four from './words-4.json';

const LEVELS = { 1: one.topics, 2: two.topics, 3: three.topics, 4: four.topics };

export const topicId = (title) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const wordTopics = (level) => LEVELS[level] || [];
export const wordsAtLevel = (level) => wordTopics(level).flatMap((t) => t.words);
export const wordTotal = Object.values(LEVELS).flat().reduce((n, t) => n + t.words.length, 0);

// Eight "what does it mean" questions, one topic after another. The wrong answers come
// from other topics of the same level, so a near-synonym can't also be right.
export const wordQuiz = (level, count = 8) => {
    const topics = wordTopics(level);
    const short = (en) => en.split(',')[0].trim();
    return Array.from({ length: count }, (_, i) => {
        const word = topics[i % topics.length].words[(i * 7 + 3) % topics[i % topics.length].words.length];
        // Wrong answers are the same kind of word (verbs with verbs), so "to ..." gives nothing away.
        const isVerb = (w) => w.en.startsWith('to ');
        const wrong = [3, 5, 8].map((step, j) => {
            const all = topics[(i + step) % topics.length].words;
            const same = all.filter((w) => isVerb(w) === isVerb(word));
            const pool = same.length ? same : all;
            return short(pool[(i * 5 + j * 6 + 1) % pool.length].en);
        });
        const answer = (i * 3 + 1) % 4;
        const choices = [...wrong];
        choices.splice(answer, 0, short(word.en));
        return { prompt: word.ko, hint: 'What does it mean?', choices, answer, why: `${word.ex} ${word.exEn}` };
    });
};
