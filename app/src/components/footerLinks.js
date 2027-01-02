// Footer columns. Guide labels match the queries people search.
export const GUIDE_LINKS = [
    { href: '/phrases', label: 'Korean phrases' },
    { href: '/how-to-say', label: 'How to say' },
    { href: '/grammar', label: 'Korean grammar' },
    { href: '/korean-words', label: 'Word lists' },
    { href: '/topik', label: 'TOPIK practice' },
    { href: '/japanese/grammar', label: 'Japanese grammar' },
    { href: '/japanese/phrases', label: 'Japanese phrases' },
];

export const FOOTER_COLUMNS = [
    {
        title: 'Learn',
        links: [
            { href: '/analyze', label: 'Break down a sentence' },
            { href: '/lyrics', label: 'Song lyrics' },
            { href: '/learn', label: 'Grammar guides' },
            { href: '/hangeul', label: 'Learn Hangeul' },
            { href: '/app', label: 'Get the app' },
            { href: '/extension', label: 'Chrome extension' },
        ],
    },
    {
        title: 'Guides',
        links: GUIDE_LINKS,
    },
    {
        title: 'Hanbok',
        links: [
            { href: '/about', label: 'About' },
            { href: '/updates', label: "What's new" },
            { href: '/pricing', label: 'Pricing' },
            { href: '/alternatives', label: 'Compare tools' },
            { href: '/feedback', label: 'Send feedback' },
            { href: 'mailto:admin@hanbokstudy.com', label: 'Email us', external: true },
        ],
    },
    {
        title: 'Follow',
        links: [
            { href: 'https://www.tiktok.com/@hanbokstudy', label: 'TikTok', external: true },
            { href: 'https://www.instagram.com/hanbokstudy', label: 'Instagram', external: true },
            { href: 'https://www.youtube.com/@HanbokStudy', label: 'YouTube', external: true },
            { href: 'https://x.com/fifltriggi', label: 'X (Twitter)', external: true },
            { href: 'https://github.com/JamesAC42/hanbok', label: 'GitHub', external: true },
        ],
    },
    {
        title: 'Legal',
        links: [
            { href: '/privacy-policy.html', label: 'Privacy Policy' },
            { href: '/terms-of-service.html', label: 'Terms of Service' },
        ],
    },
];
