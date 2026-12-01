// Real reviews, credited the way the About page credits them (Reddit handles
// where they came from Reddit). Never add a quote that isn't real.
// `source: 'reddit'` links the handle to its Reddit profile.
export const REVIEWS = [
    { quote: "Wow, this is incredible. I don't know how something like this even gets made. This will be my new go-to over AI LLMs for sure!", name: '/u/Kiolvor', source: 'reddit' },
    { quote: "Oh my god! It's exactly what I need!! I'm a highly visual person and the interface is so pretty.", name: '/u/FuriaDC', source: 'reddit' },
    { quote: 'I was amazed when I discovered this site. I have no words, really great site', name: 'Luigi Cozzolino' },
    { quote: "I use your tool nearly everyday and honestly I can't thank you enough!!!", name: '/u/Alternative-Part-436', source: 'reddit' },
    { quote: 'I use this tool for Chinese, it is very helpful to understand how sentences are built.', name: 'Sergio Hernández González' },
    { quote: 'This is such an insanely useful tool. Especially that you can see the vocabulary listed at the end.', name: '/u/tatamigalaxy_', source: 'reddit' },
];

// The strongest one gets the big card on the landing pages.
export const FEATURED_REVIEW = {
    quote: "I don't usually write post or reply on reddit but I just had to tell you that this is such an amazing website and by far the korean best translation tool I ever came across. Thank you so much for your work.",
    name: '/u/Brief_Brush_8680',
    source: 'reddit',
};

export const MORE_REVIEWS = [
    { quote: 'I loveeee this site!! the translations are super helpful and has boosted my understanding of Korean sentence structure and grammar!', name: 'W映月' },
    { quote: 'Incredibly helpful when learning Korean, helps me a lot to understand which part of the sentence comes next!', name: 'Alex Crossan' },
    ...REVIEWS.filter((r) => r.source === 'reddit'),
    { quote: 'The UI is clean and clear, and the explanations are succinct and understandable.', name: 'Daniel Sanchez' },
    { quote: 'I just started to use this website and it very helpful to understand Korean. I like it how it explains word by word and how the words are used.', name: 'hppy' },
];

export const redditProfile = (name) => `https://www.reddit.com/user/${name.replace('/u/', '')}`;
