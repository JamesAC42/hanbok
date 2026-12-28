'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Mascot from '@/components/Mascot';
import { useAuth } from '@/contexts/AuthContext';
import { trialCardShows } from '@/components/analysis/TrialCard';
import {
    askForInviteCard, dismissInviteCard, noteInviteCardSeen, noteInviteCardShared, useInviteCard,
} from '@/lib/inviteCard';
import { canShareInvite, shareInvite } from '@/lib/shareInvite';
import styles from '@/styles/components/sentenceanalyzer/nextsteps.module.scss';

const LANGUAGES = { ko: 'Korean', ja: 'Japanese', zh: 'Chinese' };

// Under the Keep box, once a word from this breakdown has been saved. It never
// opens by itself anywhere else, and the server keeps it rare (lib/inviteCard).
export default function InviteCard({ sentence, language, saving, where }) {
    const { user } = useAuth();
    const card = useInviteCard();
    const ref = useRef(null);
    const [phone, setPhone] = useState(false);
    const [failed, setFailed] = useState(false);

    useEffect(() => { setPhone(canShareInvite()); }, []);

    useEffect(() => {
        if (!user?.userId || !sentence) return undefined;
        const onSaved = () => askForInviteCard(sentence);
        window.addEventListener('hanbok:word-saved', onSaved);
        return () => window.removeEventListener('hanbok:word-saved', onSaved);
    }, [user?.userId, sentence]);

    // Never next to the Plus trial card: one offer at a time.
    const open = !!user && !!sentence && card.sentence === sentence && !!card.link && !saving
        && (card.always || !trialCardShows(user));

    useEffect(() => {
        const el = ref.current;
        if (!open || !el || typeof IntersectionObserver === 'undefined') return undefined;
        const observer = new IntersectionObserver((entries) => {
            if (!entries.some((e) => e.isIntersecting)) return;
            noteInviteCardSeen(where);
            observer.disconnect();
        }, { threshold: 0.6 });
        observer.observe(el);
        return () => observer.disconnect();
    }, [open, where]);

    if (!open) return null;

    const share = async () => {
        const how = await shareInvite(card.link, card.days);
        if (how) noteInviteCardShared(where, how);
        else if (!phone) setFailed(true);
    };

    return (
        <section className={styles.invite} ref={ref} aria-label="Invite a friend">
            <Mascot pose="wave" size={64} label="" className={styles.inviteArt} />
            {card.done ? (
                <div className={styles.inviteBody} role="status">
                    <h3 className={styles.inviteTitle}>{phone ? 'Thanks for sharing' : 'Link copied'}</h3>
                    <p className={styles.inviteText}>
                        Your link is also on your <Link href="/profile#invite">Profile</Link>, with any free months you earn.
                    </p>
                </div>
            ) : (
                <div className={styles.inviteBody}>
                    <h3 className={styles.inviteTitle}>Know someone learning {LANGUAGES[language] || 'a language'}?</h3>
                    <p className={styles.inviteText}>
                        Your link gives them {card.days} days of Plus free. You get a free month after they pay for their first one.
                    </p>
                    {failed && <input className={styles.inviteLink} readOnly value={card.link} aria-label="Your invite link" onFocus={(e) => e.target.select()} />}
                    <div className={styles.inviteActions}>
                        <button type="button" className={styles.inviteButton} onClick={share}>
                            {phone ? 'Send my link' : 'Copy my link'}
                        </button>
                        <button type="button" className={styles.inviteNo} onClick={() => dismissInviteCard(where)}>No thanks</button>
                    </div>
                </div>
            )}
        </section>
    );
}
