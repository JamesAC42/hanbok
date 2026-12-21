import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import GoogleSignInButton from '@/components/GoogleSignInButton';
import { loginHref, rememberNext } from '@/lib/anonSentences';
import styles from '@/styles/components/limitreachedpopup.module.scss';
import Mascot from '@/components/Mascot';
import { useGoogleBlocked } from '@/lib/inAppBrowser';
import { track } from '@/lib/analytics';
import { FREE_WEEKLY } from '@/lib/freePlan';

const LoginRequiredPopup = ({ onClose, type = 'words', detail = null }) => {
    const router = useRouter();
    const { isAuthenticated } = useAuth();
    const { t } = useLanguage();
    // The sign-up wall offers Google right here so the visitor stays on their sentence.
    const inlineSignup = type === 'sentence-analyses' || type === 'save-word';

    useEffect(() => {
        if (isAuthenticated) onClose();
    }, [isAuthenticated, onClose]);

    const getMessage = () => {
        switch (type) {
            // Save tapped on a search page; the word is queued (lib/pendingSaves)
            // and lands in their flashcards once they're signed in.
            case 'save-word':
                return {
                    title: detail?.word
                        ? `Keep ${detail.word} in your flashcards`
                        : detail?.count > 1 ? `Keep these ${detail.count} words in your flashcards` : 'Keep these words in your flashcards',
                    message: detail?.word
                        ? 'Sign up free and it is saved the moment your account exists. Hanbok brings it back in short reviews until it sticks.'
                        : 'Sign up free and they are saved the moment your account exists. Hanbok brings them back in short reviews until they stick.',
                    subMessage: 'No card needed. Takes one tap with Google.'
                };
            case 'related-words':
                return {
                    title: t('loginRequired.title'),
                    message: t('loginRequired.messages.related-words.main'),
                    subMessage: t('loginRequired.messages.related-words.sub')
                };
            case 'audio':
                return {
                    title: t('loginRequired.title'),
                    message: t('loginRequired.messages.audio.main'),
                    subMessage: t('loginRequired.messages.audio.sub')
                };
            // Their own sentence, quoted, with what the breakdown holds (v=own1).
            case 'sentence-analyses':
                if (detail?.text) return {
                    title: 'Your breakdown is one step away',
                    message: 'Sign up free and break this down: every word, the grammar, and audio to listen to.',
                    subMessage: `No card needed. ${FREE_WEEKLY} breakdowns a week, saved in your Library.`,
                    quote: detail.text.length > 90 ? `${detail.text.slice(0, 88)}…` : detail.text,
                };
                return {
                    title: t('loginRequired.messages.sentence-analyses.title'),
                    message: t('loginRequired.messages.sentence-analyses.main'),
                    subMessage: t('loginRequired.messages.sentence-analyses.sub')
                };
            case 'image-extracts':
                return {
                    title: t('loginRequired.title'),
                    message: t('loginRequired.messages.image-extracts.main'),
                    subMessage: t('loginRequired.messages.image-extracts.sub')
                };
            default:
                return {
                    title: t('loginRequired.title'),
                    message: t('loginRequired.messages.default.main').replace('{type}', type),
                    subMessage: t('loginRequired.messages.default.sub')
                };
        }
    };

    // How people leave the wall (Dec 20): wall_close {type, how} or wall_email_click {type}.
    // Google sign-ups show up as signup with fromWall (lib/analytics).
    const close = (how) => {
        track('wall_close', { type, how });
        onClose();
    };

    const handleLoginClick = () => {
        track('wall_email_click', { type });
        rememberNext();
        router.push(loginHref(true));
        onClose();
    };

    const { title, message, subMessage, quote } = getMessage();
    // iPhone Instagram/Facebook browsers can't do Google sign-in, so email is
    // the only way in there: show it as the main button, not a grey one.
    const googleBlocked = useGoogleBlocked();
    const googleShown = inlineSignup && !googleBlocked;

    return (
        <div className={styles.overlay} onClick={() => close('outside')}>
            <div 
                className={styles.popup} 
                onClick={e => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="login-popup-title"
                data-signup-card="wall"
            >
                <button className={styles.closeButton} onClick={() => close('x')} aria-label={t('common.close')}>×</button>
                <div className={`${styles.art} ${styles.read}`}>
                    <Mascot pose="wave" size={96} />
                </div>
                <h2 id="login-popup-title">{title}</h2>
                {quote && <p className={styles.quote}>{quote}</p>}
                <p>{message}</p>
                <p className={styles.subText}>{subMessage}</p>
                {googleShown && (
                    <div className={styles.google}>
                        <GoogleSignInButton text="signup_with" emailFallback={false} />
                    </div>
                )}
                <div className={styles.buttons}>
                    <button 
                        className={googleShown ? styles.cancelButton : styles.primaryButton}
                        onClick={handleLoginClick}
                        data-signup="email"
                    >
                        {inlineSignup ? t('loginRequired.signUpWithEmail') : t('loginRequired.createAccount')}
                    </button>
                    <button 
                        className={styles.cancelButton}
                        onClick={() => close('later')}
                    >
                        {t('loginRequired.maybeLater')}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default LoginRequiredPopup; 