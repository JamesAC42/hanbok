'use client';
import ContentPage from '@/components/ContentPage';
import Dashboard from '@/components/Dashboard';
import Footer from '@/components/Footer';
import { useAuth } from '@/contexts/AuthContext';
import styles from '@/styles/pages/learn.module.scss';

// Signed-in readers get the app shell; visitors keep the public site header.
// While auth loads, the article still renders (it is what search engines read),
// just without either shell around it.
// `bleed` drops the page padding so a page can paint edge-to-edge bands.
const LearnShell = ({ children, bleed = false }) => {
    const { user, loading } = useAuth();
    const isPublic = !loading && !user;
    // bleed: the page draws its own full-width bands (the ad landing pages).
    const body = bleed
        ? <div className={styles.bleedPage}>{children}</div>
        : <div className={`${styles.learnPage} ${isPublic ? styles.publicPage : ''}`}>{children}</div>;

    if (loading) return <div className={styles.blankShell}>{body}</div>;
    if (user) return <Dashboard>{body}</Dashboard>;
    return (
        <ContentPage>
            {body}
            <Footer />
        </ContentPage>
    );
};

export default LearnShell;
