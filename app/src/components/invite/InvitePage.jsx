'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { preload } from 'react-dom';
import ContentPage from '@/components/ContentPage';
import Dashboard from '@/components/Dashboard';
import Footer from '@/components/Footer';
import Mascot from '@/components/Mascot';
import Tiger from '@/components/Tiger';
import GoogleSignInButton from '@/components/GoogleSignInButton';
import HeroDemo from '@/components/landing/HeroDemo';
import { useAuth } from '@/contexts/AuthContext';
import { loginHref, rememberNext } from '@/lib/anonSentences';
import { track } from '@/lib/analytics';
import { PRICE_IDS, startCheckout } from '@/lib/checkout';
import { FREE_WEEKLY } from '@/lib/freePlan';
import { cleanInviteCode, saveInviteCode } from '@/lib/inviteCode';
import { PLAN_PRICES, formatPrice } from '@/lib/plans';
import { usePlayStoreApp } from '@/lib/pwa';
import styles from '@/styles/pages/invite.module.scss';

// /invite/<code>: what a friend sees after opening someone's link. A new
// account made here gets a 14-day Plus trial instead of 7 (server/utils/invites).
// The server HTML already carries the whole offer; the lookup only adds the
// inviter's first name, or says that the link doesn't work.

const DAYS = 14;
const REMINDER_DAYS = 3;
const MONTHLY = formatPrice(PLAN_PRICES.plus.monthly);

const PERKS = [
    { pose: 'study', title: 'Unlimited breakdowns', text: `Every word, ending and grammar point explained. Free accounts get ${FREE_WEEKLY} a week.` },
    { pose: 'point', title: 'Read from a photo', text: 'Snap a menu, a manga page or a screenshot and tap the words in it.' },
    { pose: 'speak', title: 'Practice out loud', text: '120 minutes a month of speaking with Horang and Sora, who talk back.' },
];

function Steps({ days, joined = false }) {
    return (
        <ol className={styles.steps}>
            <li><strong>Today</strong><span>{joined ? 'Add a card' : 'Make an account and add a card'}. You pay $0.</span></li>
            <li><strong>Day {days - REMINDER_DAYS}</strong><span>We email you a reminder.</span></li>
            <li><strong>Day {days}</strong><span>Plus becomes {MONTHLY} a month, unless you cancelled.</span></li>
        </ol>
    );
}

export default function InvitePage({ code: rawCode }) {
    const { user, loading } = useAuth();
    const router = useRouter();
    const playApp = usePlayStoreApp();
    const code = cleanInviteCode(rawCode);
    const [invite, setInvite] = useState(code ? null : { valid: false });
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);
    const viewed = useRef(false);

    preload('/images/hero/ko-desk.webp', { as: 'image', fetchPriority: 'high', media: '(min-width: 43.75rem)' });
    preload('/images/hero/ko-phone-sm.webp', { as: 'image', fetchPriority: 'high', media: '(max-width: 43.749rem)' });

    useEffect(() => {
        if (!code) return undefined;
        let gone = false;
        fetch(`/api/invites/code/${code}`, { credentials: 'include' })
            .then((res) => (res.ok ? res.json() : null))
            // No answer: keep the general wording. Sign-up checks the code anyway.
            .then((data) => { if (!gone) setInvite(data?.success ? data : { valid: true, firstName: null, days: DAYS }); })
            .catch(() => { if (!gone) setInvite({ valid: true, firstName: null, days: DAYS }); });
        return () => { gone = true; };
    }, [code]);

    const invalid = invite?.valid === false;
    const days = invite?.days || DAYS;
    const friend = invite?.firstName || 'Your friend';
    const trialDays = user?.invited ? (user.plusCardTrialDays || 0) : 0;

    // Kept until they sign up, here or on any later page.
    useEffect(() => {
        if (loading || user || !code || invalid) return;
        saveInviteCode(code);
    }, [loading, user, code, invalid]);

    let view = 'join';
    if (invalid) view = user ? 'brokenMember' : 'broken';
    else if (user && invite?.own) view = 'own';
    else if (user && trialDays > 0) view = 'start';
    else if (user?.invited) view = 'done';
    else if (user) view = 'member';

    useEffect(() => {
        if (loading || !invite || viewed.current) return;
        viewed.current = true;
        track('invite_page_view', { view });
    }, [loading, invite, view]);

    const start = async () => {
        setBusy(true);
        setFailed(false);
        const ok = await startCheckout(PRICE_IDS.PLUS_SUBSCRIPTION, { offer: 'invite', where: 'invitePage' });
        if (!ok) { setBusy(false); setFailed(true); }
    };
    const stayFree = () => {
        track('invite_stay_free');
        router.push('/home');
    };

    const signUp = (
        <div className={styles.signUp}>
            <GoogleSignInButton text="signup_with" prompt={false} onSignIn={() => track('invite_signup_click', { method: 'google' })} />
            <Link
                href={loginHref(true)}
                className={styles.email}
                data-signup="email"
                onClick={() => { rememberNext(); track('invite_signup_click', { method: 'email' }); }}
            >
                Sign up with email
            </Link>
        </div>
    );

    const thanks = <p className={styles.fine}>If you stay after your free days, {friend === 'Your friend' ? 'your friend' : friend} gets a free month as a thank you.</p>;

    // The headline: the offer for someone new, their own link for a member.
    const headline = {
        broken: { title: <>Read any sentence, <em>word by word</em></> },
        brokenMember: { title: <>Read any sentence, <em>word by word</em></> },
        done: { title: <>Welcome to <em>Hanbok</em></>, from: true },
        own: { share: true },
        member: { share: true, from: true },
    }[view] || { title: <>{days} days of Hanbok Plus, <em>free</em></>, from: true };
    if (headline.share) {
        // Someone with Plus for life has no month to win.
        headline.title = user?.lifetime ? <>Bring <em>a friend</em></> : <>Bring a friend, <em>get a free month</em></>;
        headline.lead = `They get ${days} days of Plus free.${user?.lifetime ? '' : ' Once they pay for their first month, you get one too.'}`;
    }

    const card = {
        join: (
            <>
                <h2 className={styles.cardTitle}>Start your {days} days</h2>
                {playApp ? <p className={styles.cardText}>Make a free account to begin.</p> : <Steps days={days} />}
                {signUp}
                <p className={styles.fine}>For new accounts. Cancel any time from your Profile.</p>
                {thanks}
            </>
        ),
        start: (
            <>
                <h2 className={styles.cardTitle}>Your account is ready</h2>
                {playApp ? (
                    <p className={styles.cardText}>Break down your first sentence.</p>
                ) : (
                    <>
                        <Steps days={trialDays} joined />
                        <button type="button" className={styles.primary} onClick={start} disabled={busy}>
                            {busy ? 'Opening checkout…' : `Start my ${trialDays} free days`}
                        </button>
                        {failed && <p className={styles.error} role="alert">Checkout didn&apos;t open. Please try again.</p>}
                    </>
                )}
                <button type="button" className={styles.quiet} onClick={stayFree}>Use the free plan for now</button>
                <p className={styles.fine}>The {trialDays} days stay open to you on the pricing page.</p>
            </>
        ),
        done: (
            <>
                <h2 className={styles.cardTitle}>You&apos;re all set</h2>
                <p className={styles.cardText}>{user?.tier === 2 ? 'Plus is on. Paste a line and see what every word does.' : 'You\'ve already used this invite. Your account is ready when you are.'}</p>
                <Link href="/analyze" className={styles.primary}>Break down a sentence</Link>
            </>
        ),
        own: (
            <>
                <h2 className={styles.cardTitle}>This is your invite page</h2>
                <p className={styles.cardText}>Friends who open your link see their 14 free days here. Copy the link from your Profile.</p>
                <Link href="/profile#invite" className={styles.primary}>Go to my link</Link>
            </>
        ),
        member: (
            <>
                <h2 className={styles.cardTitle}>You already have an account</h2>
                <p className={styles.cardText}>Free days from an invite are for new accounts. You have a link of your own to send, though.</p>
                <Link href="/profile#invite" className={styles.primary}>See my invite link</Link>
            </>
        ),
        broken: (
            <>
                <h2 className={styles.cardTitle}>This invite link doesn&apos;t work</h2>
                <p className={styles.cardText}>Ask your friend to send it again. You can also start with a free account: {FREE_WEEKLY} breakdowns a week, no card.</p>
                {signUp}
            </>
        ),
        brokenMember: (
            <>
                <h2 className={styles.cardTitle}>This invite link doesn&apos;t work</h2>
                <p className={styles.cardText}>It may be missing a letter. Your own link is on your Profile.</p>
                <Link href="/profile#invite" className={styles.primary}>See my invite link</Link>
            </>
        ),
    }[view];

    const page = (
        <div className={styles.page}>
            <section className={`${styles.hero} ${user ? styles.heroTall : ''}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className={styles.phoneArt} src="/images/hero/ko-phone-sm.webp" alt="" width={480} height={860} fetchPriority="high" decoding="async" />
                <div className={styles.heroInner}>
                    <div className={styles.copy}>
                        {headline.from && (
                            <p className={styles.from}>
                                <Mascot pose="head" size={30} label="" />
                                <span>{invite?.firstName ? `${invite.firstName} invited you` : 'A friend invited you'}</span>
                            </p>
                        )}
                        <h1 className={styles.title}>
                            {headline.title}
                        </h1>
                        <p className={styles.lead}>
                            {headline.lead || 'Paste a line from a drama, a song or a text. See what every word and ending does, in Korean, Japanese or Chinese.'}
                        </p>
                    </div>
                    <div className={styles.cardWrap}>
                        <Tiger pose={view === 'start' || view === 'done' ? 'celebrate' : 'wave'} size={120} label="" className={styles.tiger} />
                        <div className={styles.card}>{card}</div>
                    </div>
                </div>
            </section>

            {!user && (
                <>
                    <section className={styles.demo}>
                        <div className={styles.demoText}>
                            <h2 className={styles.heading}>Tap a word</h2>
                            <p>This is what you get for any sentence you paste in.</p>
                        </div>
                        <HeroDemo />
                    </section>
                    <section className={styles.perks}>
                        <h2 className={styles.heading}>What Plus adds</h2>
                        <ul>
                            {PERKS.map((p) => (
                                <li key={p.title}>
                                    <Mascot pose={p.pose} size={92} label="" />
                                    <h3>{p.title}</h3>
                                    <p>{p.text}</p>
                                </li>
                            ))}
                        </ul>
                    </section>
                </>
            )}
        </div>
    );

    if (user) return <Dashboard>{page}</Dashboard>;
    return <ContentPage>{page}<Footer /></ContentPage>;
}
