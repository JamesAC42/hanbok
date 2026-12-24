'use client';
import { useEffect } from 'react';
import styles from '@/styles/components/admin/dashboard.module.scss';
import useAdminData from './useAdminData';
import { SectionError } from './OverviewPanel';
import { fmt, timeAgo } from './format';

// Who has opened the Google Play test app, and who has kept it for 14 days
// (server/lib/playTesters.js). Testers who stay the full 14 days were promised
// a free month of Plus; nothing is granted from here.
const STATUS = {
    done: { label: '14 days done', chip: 'chipGood' },
    onTrack: { label: 'On track', chip: '' },
    check: { label: 'Check', chip: 'chipWarn' },
};

const day = (d) => new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const dayTime = (d) => new Date(d).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export default function PlayTestersCard({ refreshKey, onForbidden, onOpenUser }) {
    const { data, error, loading, reload } = useAdminData('/api/admin/play-testers', { onForbidden });

    useEffect(() => {
        if (refreshKey) reload(true);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [refreshKey]);

    if (!data) return error ? <SectionError error={error} onRetry={reload} /> : null;
    const t = data.totals;

    return (
        <section className={`${styles.card} ${loading ? styles.stale : ''}`}>
            <header className={styles.cardHead}>
                <div>
                    <h2>Play app testers</h2>
                    <p>
                        Signed-in people who have opened the Google Play test app. Google needs 12 testers for 14 days.
                        Anyone who keeps it the full 14 days gets the free month of Plus you promised, once you approve the list.
                    </p>
                </div>
            </header>

            <div className={styles.toolbar}>
                <span className={styles.muted}>
                    {fmt(t.accounts)} accounts: {fmt(t.done)} done 14 days, {fmt(t.onTrack)} on track, {fmt(t.check)} to check.
                    {t.signedOutDevices > 0 && ` ${fmt(t.signedOutDevices)} more ${t.signedOutDevices === 1 ? 'phone has' : 'phones have'} only used it signed out.`}
                </span>
            </div>

            {data.people.length ? (
                <div className={styles.tableWrap}>
                    <table className={styles.table}>
                        <thead><tr><th>Who</th><th>Plan</th><th>Status</th><th>First opened</th><th>Last opened</th><th>Sessions</th></tr></thead>
                        <tbody>
                            {data.people.map((p) => (
                                <tr key={p.userId} className={styles.clickRow} onClick={() => onOpenUser?.(p.userId)}>
                                    <td>
                                        <strong className={styles.breakAll}>{p.email || `User ${p.userId}`}</strong>
                                        {p.name && <span className={styles.muted}>{p.name}</span>}
                                    </td>
                                    <td>{p.plan}</td>
                                    <td>
                                        <span className={`${styles.chip} ${STATUS[p.status].chip ? styles[STATUS[p.status].chip] : ''}`}>{STATUS[p.status].label}</span>
                                        {p.status !== 'done' && <span className={styles.muted}>Day {p.dayOfTest} of 14 · done {day(p.qualifiesOn)}</span>}
                                    </td>
                                    <td>{day(p.firstLaunch)}</td>
                                    <td>{timeAgo(p.lastLaunch)}</td>
                                    <td>{fmt(p.sessions)} · {fmt(p.daysUsed)} {p.daysUsed === 1 ? 'day' : 'days'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : <p className={styles.empty}>Nobody has opened the test app signed in yet.</p>}

            {data.signedOut?.length > 0 && (
                <details className={styles.cardNote}>
                    <summary>
                        {fmt(t.signedOutDevices)} signed-out {t.signedOutDevices === 1 ? 'phone' : 'phones'}
                        {t.signedOutBeforeTest > 0 && `, ${fmt(t.signedOutBeforeTest)} from before the test opened`}
                    </summary>
                    <p className={styles.muted}>
                        Phones that opened the app but never signed in. Ones from before the test opened can only be
                        Google&apos;s review and test devices, or your own. One short session that never comes back also
                        looks like a test device. Country is only known for sessions from Dec 24 on.
                    </p>
                    <div className={styles.tableWrap}>
                        <table className={styles.table}>
                            <thead><tr><th>First opened</th><th>Last opened</th><th>Sessions</th><th>Country</th><th></th></tr></thead>
                            <tbody>
                                {data.signedOut.map((d, i) => (
                                    <tr key={i}>
                                        <td>{dayTime(d.firstLaunch)}</td>
                                        <td>{timeAgo(d.lastLaunch)}</td>
                                        <td>{fmt(d.sessions)} · {fmt(d.daysUsed)} {d.daysUsed === 1 ? 'day' : 'days'}</td>
                                        <td>{d.country || '–'}</td>
                                        <td>{d.beforeTest && <span className={styles.chip}>Before test</span>}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </details>
            )}

            <p className={styles.cardNote}>
                &quot;Check&quot; means they haven&apos;t opened the app for 3+ days, or not since day 14. They may still have it
                installed, so look them up in the Google Group or ask before deciding. Google doesn&apos;t tell us who opted in,
                so this counts app sessions, which start on Dec 23.
            </p>
        </section>
    );
}
