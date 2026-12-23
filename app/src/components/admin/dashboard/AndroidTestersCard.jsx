'use client';
import { useEffect, useState } from 'react';
import styles from '@/styles/components/admin/dashboard.module.scss';
import useAdminData from './useAdminData';
import { SectionError } from './OverviewPanel';
import { fmt, timeAgo } from './format';

// Who to email about the Google Play closed test
// (server/lib/androidTesters.js). Copy puts every email that isn't in the
// EU/EEA on the clipboard, comma-separated, ready for BCC.
const LISTS = {
    android: { label: 'Seen on Android', note: 'Signed-in people we have seen on an Android phone.' },
    unknown: { label: 'Phone not known', note: 'Active in the last 30 days, and we have never seen their phone. Write to them as "if you use an Android phone".' },
};
const HOW = {
    seen: 'Opened Hanbok on Android',
    app: 'Install card or app on Android',
    survey: 'Survey: Android',
    googlePay: 'Pays with Google Pay',
};
const SKIPPED = { unsubscribed: 'unsubscribed', unverified: 'unverified', admin: 'yours', test: 'test', noEmail: 'no email' };

const whereOf = (r) => r.country || (r.timeZone ? r.timeZone.split('/').pop().replace(/_/g, ' ') : null);

const csvOf = (rows) => [
    'email,name,plan,last_active,where,eu_eea,how_we_know',
    ...rows.map((r) => [r.email, r.name, r.plan, r.lastActive ? String(r.lastActive).slice(0, 10) : '', whereOf(r) || '', r.eea === true ? 'yes' : r.eea === false ? 'no' : '', r.evidence.join(' ')]
        .map((v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v))).join(',')),
].join('\n');

export default function AndroidTestersCard({ refreshKey, onForbidden, onOpenUser }) {
    const { data, error, loading, reload } = useAdminData('/api/admin/android-testers', { onForbidden });
    const [list, setList] = useState('android');
    const [copied, setCopied] = useState(null);

    useEffect(() => {
        if (refreshKey) reload(true);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [refreshKey]);

    useEffect(() => {
        if (!copied) return undefined;
        const timer = setTimeout(() => setCopied(null), 2500);
        return () => clearTimeout(timer);
    }, [copied]);

    if (!data) {
        return error ? <SectionError error={error} onRetry={reload} /> : null;
    }

    const part = data[list];
    const skipped = Object.entries(part.skipped || {}).filter(([, n]) => n > 0);

    const copy = async () => {
        const text = part.bcc.join(', ');
        try {
            await navigator.clipboard.writeText(text);
        } catch {
            // Older browsers: select a hidden box and copy
            const box = document.createElement('textarea');
            box.value = text;
            document.body.appendChild(box);
            box.select();
            document.execCommand('copy');
            box.remove();
        }
        setCopied(list);
    };

    const download = () => {
        const url = URL.createObjectURL(new Blob([csvOf(part.people)], { type: 'text/csv' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = `android-testers-${list}.csv`;
        link.click();
        URL.revokeObjectURL(url);
    };

    return (
        <section className={`${styles.card} ${loading ? styles.stale : ''}`}>
            <header className={styles.cardHead}>
                <div>
                    <h2>Android testers</h2>
                    <p>For the Google Play closed test. Everyone here can be emailed: no opt-outs, unverified sign-ups or your own accounts. The test isn&apos;t offered in the EU/EEA, so those people are marked and left out of the copy.</p>
                </div>
                <div className={styles.segmented} role="tablist" aria-label="Which list">
                    {Object.keys(LISTS).map((k) => (
                        <button key={k} type="button" role="tab" aria-selected={list === k}
                            className={list === k ? styles.segOn : ''} onClick={() => setList(k)}>
                            {LISTS[k].label} <span className={styles.segCount}>{fmt(data[k].bcc.length)}</span>
                        </button>
                    ))}
                </div>
            </header>

            <div className={styles.toolbar}>
                <button type="button" className={styles.pressButton} onClick={copy} disabled={!part.bcc.length}>
                    {copied === list ? `Copied ${fmt(part.bcc.length)} emails` : `Copy ${fmt(part.bcc.length)} emails for BCC`}
                </button>
                <button type="button" className={styles.ghostButton} onClick={download} disabled={!part.people.length}>
                    Download CSV
                </button>
                <span className={styles.muted}>
                    {LISTS[list].note}
                    {part.eea > 0 && ` ${fmt(part.eea)} in the EU/EEA left out of the copy.`}
                    {skipped.length > 0 && ` Not shown: ${skipped.map(([k, n]) => `${fmt(n)} ${SKIPPED[k] || k}`).join(', ')}.`}
                </span>
            </div>

            {part.people.length ? (
                <div className={styles.tableWrap}>
                    <table className={styles.table}>
                        <thead><tr><th>Who</th><th>Plan</th><th>Last active</th><th>Where</th>{list === 'android' && <th>How we know</th>}</tr></thead>
                        <tbody>
                            {part.people.map((r) => (
                                <tr key={r.userId} className={styles.clickRow} onClick={() => onOpenUser?.(r.userId)}
                                    style={r.eea === true ? { opacity: 0.55 } : undefined}>
                                    <td>
                                        <strong className={styles.breakAll}>{r.email}</strong>
                                        {r.name && <span className={styles.muted}>{r.name}</span>}
                                    </td>
                                    <td>{r.plan}</td>
                                    <td>{timeAgo(r.lastActive)}</td>
                                    <td>
                                        {whereOf(r) || '–'}
                                        {r.eea === true && <span className={`${styles.chip} ${styles.chipBad}`}>EU/EEA</span>}
                                    </td>
                                    {list === 'android' && (
                                        <td>
                                            <div className={styles.chips}>
                                                {r.evidence.map((e) => <span key={e} className={styles.chip}>{HOW[e] || e}</span>)}
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : <p className={styles.empty}>Nobody yet.</p>}

            <p className={styles.cardNote}>
                Since Dec 22 we save which kind of phone each signed-in person uses, so the Android list grows every day.
                &quot;Where&quot; comes from the paying card&apos;s country, else the browser&apos;s time zone.
            </p>
        </section>
    );
}
