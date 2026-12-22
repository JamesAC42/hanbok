'use client';
// For someone who already pays: changes their plan on the same subscription
// instead of starting a second one (server utils/planSwitch). Opened from
// /pricing when checkout answers has_subscription, from /pricing?switch=<price>,
// and from the "Switch to yearly" link on the profile page.
import { useEffect, useState } from 'react';
import { openFixCard } from '@/lib/fixCard';
import styles from '@/styles/components/limitreachedpopup.module.scss';
import Mascot from '@/components/Mascot';
import { track } from '@/lib/analytics';
import { formatPrice } from '@/lib/plans';

const money = (cents) => formatPrice(Math.round(cents) / 100);
const per = (interval) => (interval === 'year' ? 'a year' : 'a month');
const planLabel = (p) => `${p.plan} ${p.interval === 'year' ? 'yearly' : 'monthly'}`;
const dateLabel = (d) => new Date(d).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

const post = (path, priceId) => fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ priceId }),
}).then(async (res) => ({ status: res.status, ...(await res.json().catch(() => ({}))) }));

const SwitchPlanSheet = ({ priceId, onClose, from = 'pricing' }) => {
    const [preview, setPreview] = useState(null);
    const [error, setError] = useState(null);
    // 'past_due': the last charge failed, so the sheet offers the card page instead.
    const [reason, setReason] = useState(null);
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(null);

    useEffect(() => {
        let alive = true;
        post('/api/subscription/switch-preview', priceId).then((data) => {
            if (!alive) return;
            if (data.success) {
                setPreview(data);
                track('plan_switch_view', { to: planLabel(data.to), from: planLabel(data.from), where: from });
            } else { setError(data.error || 'We could not load your plan. Please try again.'); setReason(data.reason || null); }
        }).catch(() => alive && setError('We could not load your plan. Please try again.'));
        return () => { alive = false; };
    }, [priceId, from]);

    const confirm = async () => {
        setBusy(true);
        setError(null);
        track('plan_switch_click', { to: preview ? planLabel(preview.to) : 'unknown', where: from });
        try {
            const data = await post('/api/subscription/switch', priceId);
            if (data.success) {
                setDone(data);
                track('plan_switch_done', { to: planLabel(data.to), from: planLabel(data.from), where: from });
            } else setError(data.error || 'Something went wrong, and nothing changed. Please try again.');
        } catch {
            setError('Something went wrong, and nothing changed. Please try again.');
        } finally {
            setBusy(false);
        }
    };

    const finish = () => { onClose(); window.location.assign('/profile'); };

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div className={styles.popup} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="switch-plan-title">
                <button className={styles.closeButton} onClick={onClose} aria-label="Close">×</button>
                <div className={styles.art}>
                    <Mascot pose={done ? 'cheer' : 'teach'} size={96} />
                </div>
                {done ? (
                    <>
                        <h2 id="switch-plan-title">You&apos;re on {planLabel(done.to)}</h2>
                        <p>Your plan changed. Your receipt is on its way by email.</p>
                        <div className={styles.buttons}>
                            <button type="button" className={styles.upgradeButton} onClick={finish}>Done</button>
                        </div>
                    </>
                ) : preview ? (
                    <>
                        <h2 id="switch-plan-title">Switch to {planLabel(preview.to)}</h2>
                        <p>You already have {planLabel(preview.from)}, so we&apos;ll change that plan instead of starting a second one.</p>
                        <p className={styles.fine}>
                            {preview.trialing
                                ? `Nothing to pay today. Your trial carries on, then ${money(preview.to.amount)} ${per(preview.to.interval)}${preview.trialEnd ? ` from ${dateLabel(preview.trialEnd)}` : ''}.`
                                : `You pay ${money(preview.dueToday)} today: the unused part of your current plan is taken off. Then ${money(preview.to.amount)} ${per(preview.to.interval)}.`}
                            {preview.cancelling ? ' Your plan was set to end, and this keeps it going.' : ''}
                        </p>
                        {error && <p className={styles.fine} role="alert">{error}</p>}
                        <button type="button" className={styles.buyButton} onClick={confirm} disabled={busy}>
                            {busy ? 'Switching…' : `Switch to ${planLabel(preview.to)}`}
                        </button>
                        <div className={styles.buttons}>
                            <button type="button" className={styles.cancelButton} onClick={onClose}>Keep my plan</button>
                        </div>
                    </>
                ) : error ? (
                    <>
                        <h2 id="switch-plan-title">Your plan</h2>
                        <p role="alert">{reason === 'past_due' ? 'Your last payment didn\u2019t go through. Update your card and we\u2019ll charge it right away.' : error}</p>
                        {reason === 'past_due' && (
                            <button type="button" className={styles.buyButton} onClick={() => openFixCard('switch_sheet')}>Update card</button>
                        )}
                        <div className={styles.buttons}>
                            <button type="button" className={styles.cancelButton} onClick={onClose}>Close</button>
                        </div>
                    </>
                ) : (
                    <>
                        <h2 id="switch-plan-title">Checking your plan…</h2>
                        <p className={styles.fine}>One moment.</p>
                    </>
                )}
            </div>
        </div>
    );
};

export default SwitchPlanSheet;
