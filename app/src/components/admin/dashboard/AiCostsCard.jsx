'use client';
import { useEffect } from 'react';
import styles from '@/styles/components/admin/dashboard.module.scss';
import useAdminData from './useAdminData';
import { ColumnChart, Delta } from './charts';
import { fmt, fmtDate, fmtMoney, pct } from './format';

const money = (usd) => fmtMoney(usd === null || usd === undefined ? null : usd * 100, 'usd', { exact: true });
// One call often costs less than a cent.
const each = (usd) => (usd > 0 && usd < 0.0995 ? `${(usd * 100).toFixed(usd < 0.00095 ? 2 : 1)}¢` : money(usd));

const Figure = ({ label, value, children }) => (
    <div>
        <span className={styles.tileLabel}>{label}</span>
        <strong>{value}</strong>
        {children && <span className={styles.muted}>{children}</span>}
    </div>
);

// What the live site's own Gemini and OpenAI calls cost, by day and by feature.
export default function AiCostsCard({ days, tz, refreshKey, onForbidden }) {
    const costs = useAdminData(`/api/admin/stats/ai-costs?days=${days}&tz=${encodeURIComponent(tz)}`, { onForbidden });

    useEffect(() => {
        if (refreshKey) costs.reload(true);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [refreshKey]);

    const c = costs.data;
    if (!c && !costs.error) return null;
    const breakdown = c?.features.find((f) => f.key === 'breakdown');

    return (
        <section className={`${styles.card} ${costs.loading ? styles.stale : ''}`}>
            <header className={styles.cardHead}>
                <div>
                    <h2>AI costs</h2>
                    <p>What this site&apos;s own Gemini and OpenAI calls cost at list price{c?.since ? `, counted since ${fmtDate(c.since)}` : ''}.</p>
                </div>
            </header>
            {!c ? (
                <p className={styles.empty}>{costs.error} <button type="button" className={styles.linkButton} onClick={() => costs.reload()}>Try again</button></p>
            ) : !c.total.calls ? (
                <p className={styles.empty}>No AI calls counted in this period yet.</p>
            ) : (
                <>
                    <div className={styles.costFigures}>
                        <Figure label={`Last ${days} days`} value={money(c.total.costUsd)}>
                            {c.previousUsd !== null ? <Delta value={c.total.costUsd} prev={c.previousUsd} invert /> : `${fmt(c.total.calls)} calls`}
                        </Figure>
                        <Figure label="Today" value={money(c.todayUsd)} />
                        <Figure label="Monthly pace" value={money(c.perMonthUsd)}>
                            {c.perMonthUsd === null && 'After one full day of counting'}
                        </Figure>
                        {breakdown && (
                            <Figure label="One breakdown" value={each(breakdown.costUsd / breakdown.calls)}>
                                {fmt(breakdown.calls)} made
                            </Figure>
                        )}
                    </div>
                    <ColumnChart
                        points={c.daily.map((d) => ({ key: d.date, value: d.costUsd * 100, note: `${fmt(d.calls)} calls` }))}
                        label="AI cost"
                        color="var(--bp-rev)"
                        format={(cents) => money(cents / 100)}
                        height={160}
                    />
                    <div className={`${styles.tableWrap} ${styles.costTable}`}>
                        <table className={styles.table}>
                            <thead>
                                <tr>
                                    <th>What for</th>
                                    <th className={styles.num}>Cost</th>
                                    <th className={styles.num}>Calls</th>
                                    <th className={styles.num}>Each</th>
                                    <th className={styles.num}>Input reused</th>
                                </tr>
                            </thead>
                            <tbody>
                                {c.features.map((f) => (
                                    <tr key={f.key}>
                                        <td><strong>{f.label}</strong><span className={styles.muted}>{f.models.join(', ')}</span></td>
                                        <td className={styles.num}>{f.unpriced === f.calls ? 'No price' : money(f.costUsd)}</td>
                                        <td className={styles.num}>{fmt(f.calls)}</td>
                                        <td className={styles.num}>{f.unpriced === f.calls ? '–' : each(f.costUsd / f.calls)}</td>
                                        <td className={styles.num}>{f.cached ? pct(f.cached, f.input) : '0%'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <p className={styles.cardNote}>
                        &ldquo;Input reused&rdquo; is text the provider had read recently and bills at a large discount.
                    </p>
                    <p className={styles.cardNote}>
                        Not counted here: tests Claude runs outside the site, staging, Speak voice calls, spoken audio, mic dictation, and calls that timed out.
                        If Google&apos;s bill is much higher than this, look there first.
                    </p>
                    {c.total.unpriced > 0 && (
                        <p className={styles.cardNote}>{fmt(c.total.unpriced)} calls used a model with no price in server/lib/aiPrices.js, so their cost is missing.</p>
                    )}
                </>
            )}
        </section>
    );
}
