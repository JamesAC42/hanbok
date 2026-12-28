'use client';
import ContentPage from '@/components/ContentPage';
import Dashboard from '@/components/Dashboard';
import Footer from '@/components/Footer';
import { useAuth } from '@/contexts/AuthContext';
import styles from '@/styles/pages/learn.module.scss';

// Signed-in readers get the app shell; everyone else, including the first
// render while auth loads, gets the public site header. That first render is
// the server HTML that Google visitors see: it used to have no header, so when
// the header arrived after the JavaScript and the session check the whole page
// moved down and remounted, and phones logged that late moment as the page's
// Largest Contentful Paint. Signed-in readers now see the public header for a
// moment before the app shell instead.
// `bleed` drops the page padding so a page can paint edge-to-edge bands.
// `sale`: the signed-out Lifetime offer from lib/saleOffer, for the sale strip.
const LearnShell = ({ children, bleed = false, sale }) => {
    const { user } = useAuth();
    const isPublic = !user;
    // bleed: the page draws its own full-width bands (the ad landing pages).
    const body = bleed
        ? <div className={styles.bleedPage}>{children}</div>
        : <div className={`${styles.learnPage} ${isPublic ? styles.publicPage : ''}`}>{children}</div>;

    if (user) return <Dashboard>{body}</Dashboard>;
    return (
        <ContentPage sale={sale}>
            {body}
            <Footer />
        </ContentPage>
    );
};

export default LearnShell;
