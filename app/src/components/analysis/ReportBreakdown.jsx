'use client';
import { useState } from 'react';
import { track } from '@/lib/analytics';
import styles from '@/styles/components/tutorFeedback.module.scss';

// "Report this breakdown": a small link under the breakdown. Google Play asks
// apps with AI-generated content to let people flag offensive output in-app.
// Saved privately (server/controllers/contentReports.js), shown on admin Surveys.

const REASONS = [
    { id: 'offensive', label: 'Offensive or harmful' },
    { id: 'wrong', label: 'Wrong or misleading' },
    { id: 'other', label: 'Something else' },
];

export default function ReportBreakdown({ sentenceId, sentence }) {
    const [open, setOpen] = useState(false);
    const [reason, setReason] = useState(null);
    const [note, setNote] = useState('');
    const [sending, setSending] = useState(false);
    const [error, setError] = useState('');
    const [sent, setSent] = useState(false);

    const send = async () => {
        if (!reason || sending) return;
        setSending(true);
        setError('');
        try {
            const r = await fetch('/api/report', {
                method: 'POST',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ kind: 'breakdown', reason, note, sentenceId: sentenceId ?? null, text: sentenceId ? '' : (sentence || '') }),
            });
            const d = await r.json().catch(() => ({}));
            if (!r.ok || !d.success) throw new Error(d.error || 'Could not send that. Please try again.');
            track('breakdown_report', { reason });
            setSent(true);
            setOpen(false);
        } catch (e) {
            setError(e.message);
        } finally {
            setSending(false);
        }
    };

    if (sent) return <p className={styles.reportDone}>Thanks. We&apos;ll look at this breakdown.</p>;

    return (
        <div className={styles.report}>
            {!open ? (
                <button type="button" className={styles.reportLink} onClick={() => setOpen(true)}>
                    Report this breakdown
                </button>
            ) : (
                <div className={styles.why}>
                    <p className={styles.whyTitle}>What&apos;s the problem with this breakdown?</p>
                    <div className={styles.chips} role="radiogroup" aria-label="Reason">
                        {REASONS.map((r) => (
                            <button key={r.id} type="button" role="radio" aria-checked={reason === r.id}
                                className={reason === r.id ? styles.chipOn : ''} onClick={() => setReason(r.id)}>
                                {r.label}
                            </button>
                        ))}
                    </div>
                    <textarea className={styles.note} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} rows={2}
                        placeholder="Tell us more (optional)" />
                    {error && <p className={styles.error}>{error}</p>}
                    <div className={styles.actions}>
                        <button type="button" className={styles.send} onClick={send} disabled={!reason || sending}>
                            {sending ? 'Sending…' : 'Send report'}
                        </button>
                        <button type="button" className={styles.cancel} onClick={() => setOpen(false)}>Cancel</button>
                    </div>
                </div>
            )}
        </div>
    );
}
