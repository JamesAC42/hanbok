'use client';
import ContentPage from '@/components/ContentPage';
import Dashboard from '@/components/Dashboard';
import Footer from '@/components/Footer';
import { useAuth } from '@/contexts/AuthContext';
import styles from '@/styles/pages/updates.module.scss';

// Signed-in readers get the app shell; everyone else, including the first
// render while auth loads, gets the public site header (see LearnShell for why).
const UpdatesShell = ({ children }) => {
    const { user } = useAuth();
    const isPublic = !user;
    const body = <div className={`${styles.updatesPage} ${isPublic ? styles.publicPage : ''}`}>{children}</div>;

    if (user) return <Dashboard>{body}</Dashboard>;
    return (
        <ContentPage>
            {body}
            <Footer />
        </ContentPage>
    );
};

export default UpdatesShell;
