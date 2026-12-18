import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { ensureGoogleIdentity } from '@/lib/googleIdentity';
import { useInAppBrowser, useGoogleBlocked, isGoogleBlocked } from '@/lib/inAppBrowser';
import { loginHref, rememberNext } from '@/lib/anonSentences';
import { track } from '@/lib/analytics';

const EMAIL_LABEL = { signup_with: 'Sign up with email', signin_with: 'Sign in with email', continue_with: 'Continue with email' };

// In Instagram, Facebook and other in-app browsers an email sign-up button
// comes first. On iPhone, Google refuses to sign anyone in there, so it is the
// only button; on Android the Google button stays under it (see lib/inAppBrowser).
// emailFallback={false} where the email option is already the next thing on
// screen (the login page's form, the sign-up wall's email button).
const EmailInstead = ({ text, onSignIn }) => (
    <Link
        href={loginHref(text !== 'signin_with')}
        data-signup="email-inapp"
        onClick={() => {
            try { onSignIn?.(); } catch { /* never block sign-up */ }
            rememberNext();
            track('inapp_email_click', { text });
        }}
        style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '.5rem',
            width: '100%', maxWidth: 400, minHeight: 44, padding: '.6rem 1.2rem', boxSizing: 'border-box',
            borderRadius: 999, background: 'var(--bp-read, #3D64E8)', boxShadow: '0 3px 0 var(--bp-read-d, #2645B8)',
            color: '#fff', fontWeight: 800, fontSize: '1rem', textDecoration: 'none',
        }}
    >
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm8 7.2L4.5 6.5v.9L12 12.6l7.5-5.2v-.9L12 11.2z" /></svg>
        {EMAIL_LABEL[text] || EMAIL_LABEL.signup_with}
    </Link>
);

// `text` is Google's button wording (signin_with, signup_with, continue_with).
// The button fills its container, within Google's 200-400px limits.
// onSignIn runs just before the login call: the button lives in Google's iframe,
// so click handlers on a wrapper never see the click.
// prompt: also show Google One Tap. Off where the page decides that itself (phrase pages).
export default function GoogleSignInButton({ text = 'signin_with', onSignIn, prompt = true, emailFallback = true }) {
    const inApp = useInAppBrowser();
    const googleBlocked = useGoogleBlocked();
    if (inApp && googleBlocked) return emailFallback ? <EmailInstead text={text} onSignIn={onSignIn} /> : null;
    if (inApp && emailFallback) return (
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '.6rem' }}>
            <EmailInstead text={text} onSignIn={onSignIn} />
            <GoogleButton text={text} onSignIn={onSignIn} prompt={prompt} />
        </div>
    );
    return <GoogleButton text={text} onSignIn={onSignIn} prompt={prompt} />;
}

function GoogleButton({ text, onSignIn, prompt }) {
    const buttonRef = useRef(null);
    const onSignInRef = useRef(onSignIn);
    onSignInRef.current = onSignIn;
    const { login } = useAuth();

    useEffect(() => {
        const initializeGoogleSignIn = () => {
            if (typeof window !== 'undefined' && window.google && buttonRef.current) {
                google.accounts.id.initialize({
                    client_id: '404846185478-rg9vrit25ke3kbkfbntcadb69c79mv2q.apps.googleusercontent.com',
                    callback: (response) => { try { onSignInRef.current?.(); } catch { /* never block sign-in */ } login(response); }
                });
                const width = Math.max(200, Math.min(400, buttonRef.current.offsetWidth || 0)) || undefined;
                google.accounts.id.renderButton(
                    buttonRef.current,
                    { theme: "outline", size: "large", shape: "pill", text, width }
                );
                if (prompt) google.accounts.id.prompt();
            }
        };

        // The first render can't know it's an iPhone in-app browser yet (that's
        // read after mount), so this button mounts there for a moment. Don't
        // fetch Google's script for it: it can't sign anyone in there.
        if (isGoogleBlocked()) return undefined;
        let cancelled = false;
        ensureGoogleIdentity().then((ok) => {
            if (!cancelled && ok) initializeGoogleSignIn();
        });

        return () => { cancelled = true; };
    }, [login, text, prompt]);

    // data-signup marks sign-up controls for the sign-up smoke test (tests/smoke).
    return <div ref={buttonRef} data-signup="google" style={{ width: '100%', display: 'flex', justifyContent: 'center', minHeight: 44 }}></div>;
}