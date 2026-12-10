'use client';

import ContentPage from '@/components/ContentPage';
import Dashboard from '@/components/Dashboard';
import Footer from '@/components/Footer';
import { useAuth } from '@/contexts/AuthContext';
import styles from '@/styles/pages/lyrics.module.scss';

// Same idea as LearnShell: the first render (no user yet) is the public page
// Google fetches. The song list is always a child of this shell, so it is in
// that HTML. Signed-in readers swap to the app shell after the session check
// without a blank screen in front of the songs.
export default function LyricsShell({ children }) {
    const { user } = useAuth();
    const body = (
        <div className={`${styles.lyricsPage} ${user ? '' : styles.publicPage}`}>
            {children}
        </div>
    );
    if (user) return <Dashboard>{body}</Dashboard>;
    return (
        <ContentPage>
            {body}
            <Footer />
        </ContentPage>
    );
}
