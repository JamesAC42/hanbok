'use client';
import { useEffect, useRef, useState } from 'react';
import Mascot from '@/components/Mascot';
import { track } from '@/lib/analytics';
import { formatPrice, PLAN_PRICES } from '@/lib/plans';
import { canShareInvite, copyInvite, shareInvite } from '@/lib/shareInvite';
import { sendInviteEvent } from '@/lib/inviteCard';
import styles from '@/styles/components/inviteSection.module.scss';

const MONTHLY = formatPrice(PLAN_PRICES.plus.monthly);

// How the free month reaches this account, by what they pay today
// (rewardFor in server/services/inviteRewards).
const rewardLine = (reward) => {
    if (!reward) return null;
    if (reward.kind === 'credit') {
        return reward.interval === 'year'
            ? `You pay yearly, so each friend takes ${MONTHLY} off your next renewal.`
            : 'Your free month comes off your next bill.';
    }
    if (reward.reason === 'lifetime') return 'You have Plus for life, so there is no month to add for you. Your friend still gets their free days.';
    if (reward.reason === 'cancelling') return 'Your plan is set to end. A free month would start after that, with nothing to pay.';
    if (reward.reason === 'past_due') return 'Your last payment didn\'t go through. Free months wait until that is sorted.';
    if (reward.reason === 'currency') return 'Your plan isn\'t billed in US dollars, so the month isn\'t added automatically. Email us once your friend has paid and we\'ll sort it out.';
    if (reward.reason === 'trial') return 'Your free month starts when your trial ends.';
    if (reward.kind === 'gift') return 'You\'re on the free plan, so you get 30 days of Plus. No card needed, and it ends by itself.';
    return null;
};

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// "Invite a friend" on the Profile page. Always here, for everyone, so the card
// under a breakdown (components/analysis/InviteCard) can stay rare.
export default function InviteSection() {
    const [data, setData] = useState(null);
    const [phone, setPhone] = useState(false);
    const [note, setNote] = useState('');
    const ref = useRef(null);
    const input = useRef(null);

    useEffect(() => {
        setPhone(canShareInvite());
        fetch('/api/invites/me', { credentials: 'include' })
            .then((res) => (res.ok ? res.json() : null))
            .then((d) => setData(d?.enabled ? d : null))
            .catch(() => {});
    }, []);

    // Links to /profile#invite land here: the section draws after the page does.
    useEffect(() => {
        if (data && window.location.hash === '#invite') ref.current?.scrollIntoView({ block: 'start' });
    }, [data]);

    if (!data) return null;

    const done = (how) => {
        if (!how) {
            input.current?.select();
            return;
        }
        setNote(how === 'copied' ? 'Copied' : '');
        sendInviteEvent('shared');
        track('invite_share', { from: 'profile', how });
    };

    const lifetime = data.reward?.reason === 'lifetime';
    const steps = [
        { title: 'Send your link', text: 'To someone who is learning, or keeps saying they will.' },
        { title: `They get ${data.days} days`, text: `Plus is free that long on a new account. The usual is ${data.usualDays}.` },
        // Someone with Plus for life has no month to win.
        lifetime
            ? { title: 'Study together', text: 'You already have Plus for life, so this one is just for them.' }
            : { title: 'You get a month', text: 'Once they have paid for their first month, you get one free.' },
    ];
    const line = rewardLine(data.reward);

    return (
        <section id="invite" ref={ref} className={styles.section}>
            <div className={styles.head}>
                <div>
                    <h2 className={styles.title}>Invite a friend</h2>
                    <p className={styles.lead}>They get {data.days} days of Plus free. {!lifetime && 'You get a free month when they stay.'}</p>
                </div>
                <Mascot pose="wave" size={92} label="" className={styles.art} />
            </div>

            <div className={styles.linkRow}>
                <input ref={input} readOnly value={data.link.replace(/^https?:\/\//, '')} aria-label="Your invite link" onFocus={(e) => e.target.select()} />
                <button type="button" onClick={async () => done(phone ? await shareInvite(data.link, data.days) : await copyInvite(data.link))}>
                    {phone ? 'Send' : note || 'Copy link'}
                </button>
            </div>
            {phone && (
                <button type="button" className={styles.copyToo} onClick={async () => done(await copyInvite(data.link))}>{note || 'Copy it instead'}</button>
            )}
            <span className={styles.srOnly} role="status">{note && 'Link copied'}</span>

            <ol className={styles.steps}>
                {steps.map((s, i) => (
                    <li key={s.title}>
                        <span aria-hidden="true">{i + 1}</span>
                        <div><strong>{s.title}</strong><p>{s.text}</p></div>
                    </li>
                ))}
            </ol>

            {data.joined > 0 && (
                <p className={styles.tally}>
                    <strong>{count(data.joined, 'friend', 'friends')} joined</strong>
                    <strong>{count(data.months, 'free month', 'free months')} earned</strong>
                    {data.onTheWay > 0 && <strong>{data.onTheWay} on the way</strong>}
                </p>
            )}

            {line && <p className={styles.reward}>{line}</p>}
            <p className={styles.fine}>
                Up to 12 free months a year. Paying for a second account with your own card doesn&apos;t count.{' '}
                {data.firstName ? `Your friend sees your first name, ${data.firstName}, on the invite.` : 'Your friend won\'t see your name on the invite.'}
            </p>
        </section>
    );
}
