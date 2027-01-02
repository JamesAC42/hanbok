// The TOPIK word and reading levels we cover so far (/topik-words, /topik-reading).
export const STUDY_LEVELS = [
    { level: 1, exam: 'TOPIK I', words: 'The everyday words that come first: people, time, food, places and the verbs you use all day.', reading: 'Short messages and notices in simple -아요/어요 sentences.' },
    { level: 2, exam: 'TOPIK I', words: 'Plans, feelings, health, travel and errands, plus the small linking words that hold longer sentences together.', reading: 'Notices, emails and diary entries with reasons and conditions.' },
    { level: 3, exam: 'TOPIK II', words: 'Work, money, habits, news you would talk about with friends, and the set phrases TOPIK II likes.', reading: 'Short articles and essays where you look for the main idea.' },
    { level: 4, exam: 'TOPIK II', words: 'Society, research, the economy and the formal words of written Korean.', reading: 'Longer written-style texts: opinions, surveys and explanations.' },
];

export const getStudyLevel = (param) => {
    const m = /^level-([1-4])$/.exec(param || '');
    return m ? STUDY_LEVELS[Number(m[1]) - 1] : null;
};
export const wordLevelHref = (level) => `/topik-words/level-${level}`;
export const readingLevelHref = (level) => `/topik-reading/level-${level}`;
