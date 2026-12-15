import { TUTOR_HINT_SCRIPT } from '@/lib/accountHint';

export const metadata = {
    title: 'AI Korean, Japanese and Chinese Tutor',
    description: 'Ask Horang, Hanbok\'s AI tutor, about grammar, words and politeness in Korean, Japanese or Chinese. Your first question is free, no account needed.',
    alternates: { canonical: '/tutor' },
};

// The inline script hides the sales page before it paints for people who
// will get the chat app (see lib/accountHint), so it doesn't flash.
export default function Layout({ children }) {
    return (
        <>
            <script dangerouslySetInnerHTML={{ __html: TUTOR_HINT_SCRIPT }} />
            {children}
        </>
    );
}
