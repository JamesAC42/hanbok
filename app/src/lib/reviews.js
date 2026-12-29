// Real reviews, credited the way the About page credits them (Reddit handles
// where they came from Reddit). Never add a quote that isn't real.
// `source: 'reddit'` links the handle to its Reddit profile.
// `source: 'feedback'` = posted publicly on hanbokstudy.com/feedback under that
// display name; the credit links there so anyone can check it.
// Anything sent privately (email, survey) needs the person's yes first.
// `translated` names the language a quote was written in, when we show it in English.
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

// JustJenny agreed (Dec 2026) to this line being used, credited by that name
// and nothing else. Their words, with "Hanbok" capitalized.
export const JENNY_REVIEW = {
    quote: "It's difficult to get all the features in one app but Hanbok has it all.",
    name: 'JustJenny',
};

// Boglárka agreed (Dec 2026) to their words being used with their first name
// only. A free account: never label them a Plus member. Word for word.
export const BOGLARKA_REVIEW = {
    quote: 'I absolutely love the app! It has made learning Korean so much fun.',
    name: 'Boglárka',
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
    { quote: 'I use this tool for Chinese, it is very helpful to understand how sentences are built.', name: 'Sergio Hernández González', source: 'feedback' },
    { quote: 'This is such an insanely useful tool. Especially that you can see the vocabulary listed at the end.', name: '/u/tatamigalaxy_', source: 'reddit' },
];

// The one quote on the Plus trial sheet (components/CardTrialOffer): short, and
// about using Hanbok every day, which is what Plus is for.
export const PAYWALL_REVIEW = REVIEWS.find((r) => r.name === '/u/Alternative-Part-436');

// On the weekly-limit popup (components/WeeklyLimitPopup): a learner saying
// what Hanbok does for them, at the moment someone decides whether to pay.
export const LIMIT_REVIEW = ASHTON_REVIEW;

// The strongest one from Reddit.
export const FEATURED_REVIEW = {
    quote: "I don't usually write post or reply on reddit but I just had to tell you that this is such an amazing website and by far the korean best translation tool I ever came across. Thank you so much for your work.",
    name: '/u/Brief_Brush_8680',
    source: 'reddit',
};

// The big cards above the review wall: two short ones, then the long one,
// which takes the whole second row on wide screens.
export const FEATURED_REVIEWS = [JENNY_REVIEW, BOGLARKA_REVIEW, FEATURED_REVIEW];

// From the public feedback page (hanbokstudy.com/feedback), word for word,
// trimmed to whole sentences. Each backs up one section of the home page.
// Feedback post #9 is a friend's joke, not a review: never use it.
export const ONE_SITE_REVIEW = {
    quote: 'This website has everything I need for learning Korean. Before I had multiple websites with multiple jobs, but after finding this website, I only have to use one!',
    name: 'ycc4sho',
    source: 'feedback',
};
export const OWN_INTERESTS_REVIEW = {
    quote: 'I find myself learning quicker than any textbook could teach, as I’m learning grammar points and things related to my own interests!',
    name: 'Kocei Illust',
    source: 'feedback',
};

// Every review we have, word for word as people wrote them (the full list
// that used to live in components/AboutHome.jsx). Shown on the review wall.
export const ALL_REVIEWS = [
    JENNY_REVIEW,
    BOGLARKA_REVIEW,
    ASHTON_REVIEW,
    TONI_REVIEW,
    { quote: 'I loveeee this site!! the translations are super helpful and has boosted my understanding of Korean sentence structure and grammar!', name: 'W映月', source: 'feedback' },
    { quote: 'Incredibly helpful when learning Korean, helps me a lot to understand which part of the sentence comes next!', name: 'Alex Crossan', source: 'feedback' },
    { quote: 'The UI is clean and clear, and the explanations are succinct and understandable.', name: 'Daniel Sanchez', source: 'feedback' },
    { quote: 'I was amazed when I discovered this site. I have no words, really great site', name: 'Luigi Cozzolino', source: 'feedback', translated: 'Italian' },
    { quote: 'Wow. really great, I will definitely try more sentences. it\'s exactly what a a Chinese learner would need', name: 'foxitt 22', source: 'feedback' },
    { quote: 'I use this tool for Chinese, it is very helpful to understand how sentences are built. I really like the ease of use and all the information it provides.', name: 'Sergio Hernández González', source: 'feedback' },
    { quote: '너무 좋다', name: 'Sung Hyo Park', source: 'feedback' },
    { quote: 'I just started to use this website and it very helpful to understand Korean. I like it how it explains word by word and how the words are used.', name: 'hppy', source: 'feedback' },
    { quote: 'It\'s great! I really like the grammar explanations.', name: 'Just Add Pepper', source: 'feedback' },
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
    ONE_SITE_REVIEW,
    OWN_INTERESTS_REVIEW,
    { quote: 'This is very good at analyzing sentences, I personally use it for Japanese study and it has been wonderful, the breaking down helped me with nuances that I would have missed cuz I understood it literallly', name: 'paulmortal', source: 'feedback' },
    { quote: 'As a long time student of the Korean language, I find your app incredibly helpful.', name: 'twc57', source: 'feedback' },
    { quote: 'This website is amazing! It\'s helped me a lot with reading and understanding Chinese.', name: 'Red', source: 'feedback' },
    { quote: 'This website helped me a lot in my Turkish learning journey, especially considering how confusing some Turkish suffixes are', name: 'Solleh Farooq', source: 'feedback' },
    { quote: 'This site is very useful, I found it on tiktok and am really grateful', name: 'Veronica', source: 'feedback' },
    { quote: 'Fantastic website and very helpful for translations and explanations!', name: 'Isabelle D.', source: 'feedback' },
];

export const MORE_REVIEWS = ALL_REVIEWS.filter((r) => !FEATURED_REVIEWS.some((f) => f.name === r.name));

export const redditProfile = (name) => `https://www.reddit.com/user/${name.replace('/u/', '')}`;
