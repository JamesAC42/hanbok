// Real reviews, credited the way the About page credits them (Reddit handles
// where they came from Reddit). Never add a quote that isn't real.
// `source: 'reddit'` links the handle to its Reddit profile.
// Ashton agreed (Dec 2026) to this being used with their first name only.
// Word for word, trimmed to whole sentences. Don't add anything that identifies them.
export const ASHTON_REVIEW = {
    quote: 'It explains the conjugation and corrects grammar conflicts in sentences which aligns really well with what works for me when it comes to learning and committing things to memory.',
    name: 'Ashton',
};

// Toni agreed (Dec 2026) to this being used with their first name only. A free
// account: never label them a Plus member. Word for word; the "…" marks where
// the start of their sentence was cut.
export const TONI_REVIEW = {
    quote: '…if everything goes well I can see myself deleting all of the other Korean learning apps that I currently have. I love the way this breaks down the sentences.',
    name: 'Toni',
};

// One sentence under the home page hero, word for word: the last sentence of
// /u/Kiolvor's review below.
export const HERO_REVIEW = {
    quote: 'This will be my new go-to over AI LLMs for sure!',
    name: '/u/Kiolvor',
    source: 'reddit',
};

export const REVIEWS = [
    { quote: "Wow, this is incredible. I don't know how something like this even gets made. This will be my new go-to over AI LLMs for sure!", name: '/u/Kiolvor', source: 'reddit' },
    TONI_REVIEW,
    ASHTON_REVIEW,
    { quote: "I use your tool nearly everyday and honestly I can't thank you enough!!!", name: '/u/Alternative-Part-436', source: 'reddit' },
    { quote: 'I use this tool for Chinese, it is very helpful to understand how sentences are built.', name: 'Sergio Hernández González' },
    { quote: 'This is such an insanely useful tool. Especially that you can see the vocabulary listed at the end.', name: '/u/tatamigalaxy_', source: 'reddit' },
];

// The one quote on the Plus trial sheet (components/CardTrialOffer): short, and
// about using Hanbok every day, which is what Plus is for.
export const PAYWALL_REVIEW = REVIEWS.find((r) => r.name === '/u/Alternative-Part-436');

// On the weekly-limit popup (components/WeeklyLimitPopup): a learner saying
// what Hanbok does for them, at the moment someone decides whether to pay.
export const LIMIT_REVIEW = ASHTON_REVIEW;

// The strongest one gets the big card on the landing pages.
export const FEATURED_REVIEW = {
    quote: "I don't usually write post or reply on reddit but I just had to tell you that this is such an amazing website and by far the korean best translation tool I ever came across. Thank you so much for your work.",
    name: '/u/Brief_Brush_8680',
    source: 'reddit',
};

// Every review we have, word for word as people wrote them (the full list
// that used to live in components/AboutHome.jsx). Shown on the review wall.
export const ALL_REVIEWS = [
    ASHTON_REVIEW,
    TONI_REVIEW,
    { quote: 'I loveeee this site!! the translations are super helpful and has boosted my understanding of Korean sentence structure and grammar!', name: 'W映月' },
    { quote: 'Incredibly helpful when learning Korean, helps me a lot to understand which part of the sentence comes next!', name: 'Alex Crossan' },
    { quote: 'The UI is clean and clear, and the explanations are succinct and understandable.', name: 'Daniel Sanchez' },
    { quote: 'I was amazed when I discovered this site. I have no words, really great site', name: 'Luigi Cozzolino' },
    { quote: 'Wow. really great, I will definitely try more sentences. it\'s exactly what a a Chinese learner would need', name: 'foxitt 22' },
    { quote: 'I use this tool for Chinese, it is very helpful to understand how sentences are built. I really like the ease of use and all the information it provides.', name: 'Sergio Hernández González' },
    { quote: '너무 좋다', name: 'Sung Hyo Park' },
    { quote: 'I just started to use this website and it very helpful to understand Korean. I like it how it explains word by word and how the words are used.', name: 'hppy' },
    { quote: 'It\'s great! I really like the grammar explanations.', name: 'Just Add Pepper' },
    { quote: 'Wow, this is incredible. I don\'t know how something like this even gets made. This will be my new go-to over AI LLMs for sure!', name: '/u/Kiolvor', source: 'reddit' },
    { quote: 'Oh my god! It\'s exactly what I need!! I\'m a highly visual person and the interface is so pretty. The way it is right now is pretty much what I need for my language journey.', name: '/u/FuriaDC', source: 'reddit' },
    { quote: '와 이거 진짜 대박하다 감사합니다😭', name: '/u/Sseyh', source: 'reddit' },
    { quote: 'OMG!!!!! Thank you so, so, soooo much!!!!! Will be using your site from now on, and I\'m sure it\'s going to help me so much!!!!!!', name: '/u/Excellent-Sugar-7705', source: 'reddit' },
    { quote: 'This is absolutely amazing!', name: '/u/New-Dragonfruit-1835', source: 'reddit' },
    { quote: 'I don\'t usually write post or reply on reddit but I just had to tell you that this is such an amazing website and by far the korean best translation tool I ever came across. Thank you so much for your work.', name: '/u/Brief_Brush_8680', source: 'reddit' },
    { quote: 'This is such an insanely useful tool. Especially that you can see the vocabulary listed at the end. I will probably use this daily from now on haha.', name: '/u/tatamigalaxy_', source: 'reddit' },
    { quote: 'this is A MA ZING!!!', name: '/u/Puzzled-Effort-4125', source: 'reddit' },
    { quote: 'I use your tool nearly everyday and honestly I can\'t thank you enough!!!', name: '/u/Alternative-Part-436', source: 'reddit' },
    { quote: 'Absolutely love it!', name: '/u/Late_Bag_4044', source: 'reddit' },
];

export const MORE_REVIEWS = ALL_REVIEWS.filter((r) => r.name !== FEATURED_REVIEW.name);

export const redditProfile = (name) => `https://www.reddit.com/user/${name.replace('/u/', '')}`;
