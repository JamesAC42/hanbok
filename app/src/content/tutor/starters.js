// The cards on a blank Tutor chat. Tapping one asks `q`, or puts `fill` in the
// box when the learner has to add something of their own. `show` is the line
// on the card.

export const languageName = (code, names) => {
    if (code === 'zh-TW') return 'Traditional Chinese';
    const name = names[code] || 'the language';
    return name.charAt(0).toUpperCase() + name.slice(1);
};

const CHECK = { id: 'check', tone: 'rev', title: 'Check my sentence', show: 'Write one and see what to fix', fill: 'Can you check this? ' };

const OWN = {
    ko: [
        { id: 'polite', q: 'Can I say 밥 먹었어? to my boss?' },
        { id: 'which', q: 'Is it 은/는 or 이/가? I keep mixing them up', show: 'Is it 은/는 or 이/가?' },
        { id: 'practice', q: 'Help me practice word order' },
        { id: 'meaning', q: 'What does 눈치 mean? I hear it in every drama', show: 'What is 눈치? I hear it in every drama' },
        { id: 'say', q: 'How do I say I want to do something?' },
    ],
    ja: [
        { id: 'polite', q: 'How do I say no politely at work?' },
        { id: 'which', q: 'What is the difference between は and が?', show: 'Is it は or が?' },
        { id: 'practice', q: 'Help me practice particles' },
        { id: 'meaning', q: 'What does よろしくお願いします really mean?' },
        { id: 'say', q: 'How do I say I want to do something?' },
    ],
    zh: [
        { id: 'polite', q: 'How do I ask a stranger for help politely?' },
        { id: 'which', q: 'What is the difference between 的, 得 and 地?', show: 'Is it 的, 得 or 地?' },
        { id: 'practice', q: 'Help me practice word order' },
        { id: 'meaning', q: 'What does 加油 mean? When do people say it?', show: 'What is 加油? When do people say it?' },
        { id: 'say', q: 'How do I say I want to do something?' },
    ],
};

const forAny = (name) => [
    { id: 'polite', q: `How do I ask a stranger for help politely in ${name}?`, show: 'Asking a stranger for help' },
    { id: 'which', q: `Which two ${name} words do learners mix up the most?`, show: 'Two words learners mix up' },
    { id: 'practice', q: 'Help me practice word order' },
    { id: 'meaning', q: `Teach me a ${name} expression people use every day`, show: 'An expression people use every day' },
    { id: 'say', q: 'How do I say I want to do something?' },
];

const CARD = {
    polite: { tone: 'purple', title: 'How polite is this?' },
    which: { tone: 'read', title: 'Which one do I use?' },
    practice: { tone: 'und', title: 'Give me practice' },
    meaning: { tone: 'keep', title: 'What does this mean?' },
    say: { tone: 'flame', title: 'How do I say it?' },
};

// For a chat about a sentence they broke down.
export const SENTENCE_STARTERS = [
    { id: 's-why', tone: 'read', title: 'Take it apart', show: 'Why is it built this way?', q: 'Why is this sentence built this way?' },
    { id: 's-other', tone: 'purple', title: 'Say it differently', show: 'To a friend, or to a boss', q: 'How would I say this to a friend, and to someone I should be polite to?' },
    { id: 's-quiz', tone: 'und', title: 'Quiz me on it', show: 'One question to see if it stuck', q: 'Quiz me on this sentence' },
    { id: 's-mine', tone: 'flame', title: 'Use it myself', show: 'Write my own with the same pattern', q: 'Help me write my own sentence with the same pattern' },
];

export const startersFor = (code, name) => [
    CHECK,
    ...(OWN[code] || forAny(name)).map((s) => ({ ...CARD[s.id], show: s.q, ...s })),
];
