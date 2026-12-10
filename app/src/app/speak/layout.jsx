export const metadata = {
    // A string title here would drop the root "%s | Hanbok" template for child
    // routes, so /speak/history would render with no suffix at all.
    title: {
        absolute: 'Speak Korean with an AI Tutor | Hanbok',
        template: '%s | Hanbok',
    },
    description: 'Practice speaking out loud with Horang, Hanbok\'s AI tutor. Order coffee, take a taxi or survive a K-drama scene, and get help in English whenever you\'re stuck.',
    alternates: { canonical: '/speak' },
};

export default function Layout({ children }) {
    return children;
}
