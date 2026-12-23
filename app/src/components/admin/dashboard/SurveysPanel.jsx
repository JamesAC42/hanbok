'use client';
import { useEffect } from 'react';
import styles from '@/styles/components/admin/dashboard.module.scss';
import useAdminData from './useAdminData';
import { BarList, StatTile } from './charts';
import { PanelSkeleton, SectionError } from './OverviewPanel';
import { fmt, pct, timeAgo } from './format';
import AndroidTestersCard from './AndroidTestersCard';
import PlayTestersCard from './PlayTestersCard';

// Answers to the one-time "If Hanbok were an app on your phone, would you use
// it?" corner card (server/controllers/appSurvey.js). All time, since each
// person only sees it once.
const ANSWER = {
    yes: { label: 'Yes', color: 'var(--bp-und)' },
    maybe: { label: 'Maybe', color: 'var(--bp-keep)' },
    no: { label: 'No', color: 'var(--bp-rev)' },
};
const GROUP = { anon: 'Signed out', free: 'Free', trial: 'On the free Plus trial', basic: 'Basic (paying)', plus: 'Plus (paying)' };
const PHONE = { iphone: 'iPhone', android: 'Android', skipped: 'Skipped' };
const PHONE_COLOR = { iphone: 'var(--bp-read)', android: 'var(--bp-und)', skipped: 'var(--bp-gray)' };

// "What stopped you from keeping Plus?" from the trial-ended popup
// (server/controllers/trialFeedback.js)
const WHY = {
    price: { label: 'Too expensive', color: 'var(--bp-rev)' },
    notEnoughUse: { label: "Didn't use it enough", color: 'var(--bp-keep)' },
    missing: { label: 'Missing something', color: 'var(--bp-purple)' },
    didntNotice: { label: "Didn't know they had Plus", color: 'var(--bp-read)' },
    other: { label: 'Something else', color: 'var(--bp-gray)' },
};

const TrialFeedbackCard = ({ data, onOpenUser }) => (
    <section className={styles.card}>
        <header className={styles.cardHead}>
            <div>
                <h2>What stopped you from keeping Plus?</h2>
                <p>Asked when someone closes the &quot;free week is over&quot; popup without keeping Plus. {fmt(data.answered)} answers so far.</p>
            </div>
        </header>
        <BarList rows={Object.keys(WHY).map((k) => ({ key: k, label: WHY[k].label, value: data.reasons[k] || 0, note: pct(data.reasons[k] || 0, data.answered), color: WHY[k].color }))} empty="No answers yet" />
        {data.recent.length > 0 && (
            <div className={styles.tableWrap}>
                <table className={styles.table}>
                    <thead><tr><th>When</th><th>Who</th><th>Reason</th><th>In their words</th></tr></thead>
                    <tbody>
                        {data.recent.map((r, i) => (
                            <tr key={i} style={{ cursor: 'pointer' }} onClick={() => onOpenUser?.(r.userId)}>
                                <td>{timeAgo(r.at)}</td>
                                <td>#{r.userId}{r.trialSource === 'returning' ? ' · returning' : ''}</td>
                                <td>{WHY[r.reason]?.label || r.reason}</td>
                                <td>{r.note || '–'}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        )}
    </section>
);

// Installing Hanbok as an app (server/controllers/admin/appInstallStats.js).
const PLATFORM = { android: 'Android', ios: 'iPhone and iPad', desktop: 'Computer' };
const PLATFORM_COLOR = { android: 'var(--bp-und)', ios: 'var(--bp-read)', desktop: 'var(--bp-gray)' };

const AppInstallCard = ({ data }) => (
    <section className={styles.card}>
        <header className={styles.cardHead}>
            <div>
                <h2>Hanbok as an app</h2>
                <p>Last {data.days} days. Installs from the phone card, the /app page and the browser&apos;s own install button. People, not taps.</p>
            </div>
        </header>
        <div className={styles.tiles}>
            <StatTile label="Installed" accent="var(--bp-und)" value={fmt(data.installs.people)}>
                <span>{fmt(data.allTime.installs)} all time · {fmt(data.installs.iosStepsShown)} iPhone visitors shown the steps</span>
            </StatTile>
            <StatTile label="Opened the app" accent="var(--bp-read)" value={fmt(data.appUse.people)}>
                <span>{fmt(data.appUse.sessions)} sessions · {fmt(data.allTime.appUsers)} people all time</span>
            </StatTile>
            <StatTile label="Install card" accent="var(--bp-keep)" value={pct(data.card.clicked, data.card.seen)}>
                <span>{fmt(data.card.clicked)} of {fmt(data.card.seen)} tapped Install · {fmt(data.card.dismissed)} closed it</span>
            </StatTile>
            <StatTile label="From the Play Store app" accent="var(--bp-purple)" value={fmt(data.appUse.byShell.twa)}>
                <span>{fmt(data.appUse.byShell.pwa)} from the home screen app</span>
            </StatTile>
        </div>
        <div className={styles.twoCol}>
            <div>
                <h3 className={styles.subHead}>Installs by device</h3>
                <BarList rows={Object.keys(PLATFORM).map((k) => ({ key: k, label: PLATFORM[k], value: data.installs.byPlatform[k] || 0, color: PLATFORM_COLOR[k] }))} empty="No installs yet" />
            </div>
            <div>
                <h3 className={styles.subHead}>Who opens the app</h3>
                <BarList rows={Object.keys(GROUP).map((k) => ({ key: k, label: GROUP[k], value: data.appUse.byGroup[k] || 0, color: 'var(--bp-read)' }))} empty="Nobody yet" />
            </div>
        </div>
    </section>
);

const phoneRows = (counts) => Object.keys(PHONE).map((k) => ({ key: k, label: PHONE[k], value: counts[k], color: PHONE_COLOR[k] }));

export default function SurveysPanel({ refreshKey, onForbidden, onLoaded, onOpenUser }) {
    const survey = useAdminData('/api/admin/stats/app-survey', { onForbidden });
    const trialWhy = useAdminData('/api/admin/stats/trial-feedback', { onForbidden });
    const installs = useAdminData('/api/admin/stats/app-install', { onForbidden });

    useEffect(() => {
        if (refreshKey) { survey.reload(true); trialWhy.reload(true); installs.reload(true); }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [refreshKey]);

    useEffect(() => {
        if (survey.data) onLoaded?.(survey.data.cachedAt);
    }, [survey.data, onLoaded]);

    const d = survey.data;
    if (!d) return survey.error ? <SectionError error={survey.error} onRetry={survey.reload} /> : <PanelSkeleton />;

    const t = d.totals;
    const interested = t.yes + t.maybe;
    const iphones = d.platforms.all.iphone;

    return (
        <div className={`${styles.panel} ${survey.loading ? styles.stale : ''}`}>
            <PlayTestersCard refreshKey={refreshKey} onForbidden={onForbidden} onOpenUser={onOpenUser} />
            <AndroidTestersCard refreshKey={refreshKey} onForbidden={onForbidden} onOpenUser={onOpenUser} />
            {installs.data && <AppInstallCard data={installs.data} />}
            {trialWhy.data && <TrialFeedbackCard data={trialWhy.data} onOpenUser={onOpenUser} />}
            <div className={styles.tiles}>
                <StatTile label="Saw the question" accent="var(--bp-gray)" value={fmt(t.seen)}>
                    <span>{fmt(t.answered)} answered ({pct(t.answered, t.seen)}) · {fmt(t.dismissed)} closed it</span>
                </StatTile>
                <StatTile label="Would use an app" accent="var(--bp-und)" value={pct(t.yes, t.answered)}>
                    <span>{fmt(t.yes)} yes · {fmt(t.maybe)} maybe · {fmt(t.no)} no</span>
                </StatTile>
                <StatTile label="Interested on iPhone" accent="var(--bp-read)" value={fmt(iphones)}>
                    <span>of {fmt(interested)} yes or maybe · {fmt(d.platforms.all.android)} on Android</span>
                </StatTile>
                <StatTile label="Paying and interested on iPhone" accent="var(--bp-purple)" value={fmt(d.platforms.paying.iphone)}>
                    <span>{fmt(d.platforms.paying.android)} on Android</span>
                </StatTile>
            </div>

            <div className={styles.twoCol}>
                <section className={styles.card}>
                    <header className={styles.cardHead}>
                        <div>
                            <h2>If Hanbok were an app, would you use it?</h2>
                            <p>The October to December survey card. Retired when the app shipped; these are the final answers.</p>
                        </div>
                    </header>
                    <BarList rows={Object.keys(ANSWER).map((k) => ({ key: k, label: ANSWER[k].label, value: t[k], note: pct(t[k], t.answered), color: ANSWER[k].color }))} empty="No answers yet" />
                    <h3 className={styles.subHead}>By who&apos;s answering</h3>
                    <table className={styles.miniTable}>
                        <thead><tr><th /><th>Answered</th><th>Yes</th><th>Maybe</th><th>No</th></tr></thead>
                        <tbody>
                            {d.byGroup.map((g) => (
                                <tr key={g.group}>
                                    <td>{GROUP[g.group] || g.group}</td>
                                    <td>{fmt(g.answered)}</td>
                                    <td>{fmt(g.yes)}</td>
                                    <td>{fmt(g.maybe)}</td>
                                    <td>{fmt(g.no)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </section>

                <section className={styles.card}>
                    <header className={styles.cardHead}>
                        <div>
                            <h2>Which phone?</h2>
                            <p>Asked after a Yes or Maybe.</p>
                        </div>
                    </header>
                    <BarList rows={phoneRows(d.platforms.all)} empty="No answers yet" />
                    <h3 className={styles.subHead}>Only those who said Yes</h3>
                    <BarList rows={phoneRows(d.platforms.yes)} empty="No answers yet" />
                    <h3 className={styles.subHead}>Only paying learners</h3>
                    <BarList rows={phoneRows(d.platforms.paying)} empty="No answers yet" />
                </section>
            </div>

            <section className={styles.card}>
                <header className={styles.cardHead}>
                    <div>
                        <h2>Latest answers</h2>
                        <p>Click a signed-in learner to open them.</p>
                    </div>
                </header>
                {d.recent.length ? (
                    <div className={styles.tableWrap}>
                        <table className={styles.table}>
                            <thead><tr><th>When</th><th>Who</th><th>Answer</th><th>Phone</th></tr></thead>
                            <tbody>
                                {d.recent.map((r, i) => (
                                    <tr key={i} style={r.userId !== null ? { cursor: 'pointer' } : undefined}
                                        onClick={r.userId !== null ? () => onOpenUser?.(r.userId) : undefined}>
                                        <td>{timeAgo(r.at)}</td>
                                        <td>{r.userId !== null ? `${GROUP[r.group] || r.group} · #${r.userId}` : GROUP.anon}</td>
                                        <td>{ANSWER[r.answer]?.label || r.answer}</td>
                                        <td>{r.platform ? PHONE[r.platform] : '–'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : <p className={styles.empty}>No answers yet.</p>}
            </section>
        </div>
    );
}
