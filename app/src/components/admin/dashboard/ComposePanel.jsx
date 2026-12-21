'use client';
import { useEffect, useState } from 'react';
import styles from '@/styles/components/admin/dashboard.module.scss';
import useAdminData from './useAdminData';
import { ColumnChart, BarList, Delta, StatTile } from './charts';
import { PanelSkeleton, SectionError } from './OverviewPanel';
import { fmt, languageLabel, pct, timeAgo, TIERS } from './format';

const pctOf = (rate) => (rate === null || rate === undefined ? '–' : `${Math.round(rate * 100)}%`);
const score = (n) => (n === null || n === undefined ? '–' : Math.round(n));
const secs = (ms) => (ms === null || ms === undefined ? '–' : `${(ms / 1000).toFixed(1)}s`);

const LABELS = {
    // finding it
    promo_click: 'Pressed a link to Compose (any place)',
    promo_view: 'Saw the Home card',
    announcement_view: 'Saw the one-time popup',
    announcement_dismiss: 'Closed the popup',
    try_focus: 'Tapped the answer box on the Home card',
    try_hint: 'Asked for the words on the Home card',
    try_hide: 'Pressed Not now on the Home card',
    page_view: 'Opened the Compose page',
    signup_click: 'Clicked sign up (signed out)',
    // research card
    why_open: 'Reopened the research card',
    why_hide: 'Hid the research card',
    why_try: 'Tapped a particle in the mini quiz',
    why_start: 'Clicked "Start a set" under the research',
    // setup
    source_pick: 'Changed what to write',
    level_pick: 'Changed the level',
    start_click: 'Pressed Start',
    resume_click: 'Resumed a set',
    end_early_click: 'Ended a set from the resume card',
    // during
    first_sentence: 'Got the first sentence',
    hint_open: 'Opened the hints',
    mic_start: 'Started the microphone',
    mic_text: 'Said an answer and got it as text',
    mic_failed: 'Said an answer and got nothing back',
    mic_denied: 'Blocked the microphone',
    next_click: 'Pressed Continue on a result',
    try_again: 'Tried a graded sentence again',
    try_after_reveal: 'Tried after seeing the answer',
    close_set: 'Closed a set with X',
    typing_tip_click: 'Opened typing practice from the tip',
    typing_tip_hide: 'Hid the typing tip',
    // after
    summary_view: 'Saw the results screen',
    sentence_open: 'Opened a sentence in the results',
    breakdown_click: 'Clicked "Break it down"',
    again_click: 'Started another set from the results',
    review_view: 'Opened a past set',
    history_show_all: 'Showed all past sets',
};
const SOURCES = { level: 'New sentences', grammar: 'Saved grammar', mine: 'Their analyzed sentences' };
const INPUTS = { typed: 'Typed', voice: 'Dictated' };
const VERDICTS = { perfect: 'Perfect', great: 'Great', close: 'Close', partial: 'Partly right', off: 'Off', wrong_language: 'Wrong language' };
const ERRORS = {
    particle: 'Particles', conjugation: 'Conjugation', tense: 'Tense', politeness: 'Politeness level', word_choice: 'Word choice', spelling: 'Spelling',
    word_order: 'Word order', missing: 'Missing words', extra: 'Extra words', spacing: 'Spacing', meaning: 'Meaning', other: 'Other',
};
const ENDINGS = { finished: 'Finished every sentence', 'ended early': 'Ended early', 'left open': 'Left open (can resume)', 'started a new set instead': 'Dropped for a new set' };
const ENDING_COLORS = { finished: 'var(--bp-und)', 'ended early': 'var(--bp-keep)', 'left open': 'var(--bp-gray)', 'started a new set instead': 'var(--bp-flame)' };
const BAND_COLORS = { '95-100': 'var(--bp-und)', '80-94': 'var(--bp-und-line)', '60-79': 'var(--bp-keep)', '40-59': 'var(--bp-flame)', '0-39': 'var(--bp-rev)' };
const FAILS = { daily_cap: 'Hit the daily cap on sets', empty_grammar: 'Picked saved grammar with none saved', empty_mine: 'Picked their sentences with too few', no_sentences: 'The model wrote no sentences', error: 'Writing the set failed' };
const WHERE = {
    sidebar: 'Sidebar', sidebar_new: 'Sidebar with the New badge', analysis: 'Link after a breakdown', home_promo: 'Home: big "new" card', home_try: 'Home: card with a sentence to write, side column', home_try_top: 'Home: card with a sentence to write, top of the page', home_daily: 'Home: today\'s sentence, for people who wrote before',
    home_card: 'Home: small card', announcement: 'One-time popup', limit: 'Out-of-answers card', other: 'Not tagged',
};
const FROM = { analysis: 'A breakdown', home: 'Home', home_try: 'Home, with an answer written (side column)', home_try_top: 'Home, with an answer written (top of the page)', home_daily: 'Home, with today\'s sentence answered', announcement: 'The popup', other: 'Sidebar or a direct link' };

const eventRows = (rows, color) => rows.map((r) => ({ key: r.key, label: LABELS[r.key] || r.key, value: r.uses, note: `${fmt(r.people)} people`, color }));
const countRows = (rows, labels, color) => rows.map((r) => ({ key: r.key, label: labels[r.key] || r.key, value: r.count, color: typeof color === 'function' ? color(r.key) : color }));

function SplitTable({ title, rows, label = (k) => k }) {
    if (!rows?.length) return null;
    return (
        <>
            <h3 className={styles.subHead}>{title}</h3>
            <table className={styles.miniTable}>
                <thead><tr><th /><th>Answers</th><th>People</th><th>Avg score</th><th>95+</th></tr></thead>
                <tbody>
                    {rows.map((r) => (
                        <tr key={r.key}>
                            <td>{label(r.key)}</td>
                            <td>{fmt(r.answers)}</td>
                            <td>{fmt(r.people)}</td>
                            <td>{score(r.avgScore)}</td>
                            <td>{pctOf(r.cleanRate)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </>
    );
}

function AnswerTable({ rows, onOpenUser, empty }) {
    if (!rows.length) return <p className={styles.empty}>{empty}</p>;
    return (
        <div className={styles.tableWrap}>
            <table className={styles.table}>
                <thead><tr><th>When</th><th>Learner</th><th>Asked to say</th><th>They wrote</th><th>A native would say</th><th>Score</th><th>Mistakes</th><th>Grading</th></tr></thead>
                <tbody>
                    {rows.map((a) => (
                        <tr key={a.attemptId} className={styles.clickRow} tabIndex={0}
                            onClick={() => onOpenUser(a.userId)}
                            onKeyDown={(ev) => { if (ev.key === 'Enter') onOpenUser(a.userId); }}>
                            <td>{timeAgo(a.at)}</td>
                            <td><strong>{a.name}</strong><span className={styles.muted}>{a.level} · {INPUTS[a.input] || a.input}{a.tryNumber > 1 ? ` · try ${a.tryNumber}` : ''}</span></td>
                            <td>{a.native}</td>
                            <td lang={a.language}>{a.answer}</td>
                            <td lang={a.language}>{a.natural || '–'}</td>
                            <td className={styles.num}><strong>{score(a.score)}</strong><span className={styles.muted}>{VERDICTS[a.verdict] || a.verdict}</span></td>
                            <td>{a.errors.map((e) => ERRORS[e] || e).join(', ') || '–'}</td>
                            <td><span className={styles.muted}>{a.model === 'exact' ? 'exact match' : `${a.model} · ${secs(a.ms)}`}</span></td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

const CHART = [
    { key: 'answers', label: 'Answers graded', color: 'var(--bp-pink)' },
    { key: 'sets', label: 'Sets started', color: 'var(--bp-und)' },
    { key: 'writers', label: 'People practicing', color: 'var(--bp-flame)' },
];

export default function ComposePanel({ days, tz, refreshKey, onForbidden, onLoaded, onOpenUser }) {
    const compose = useAdminData(`/api/admin/stats/compose?days=${days}&tz=${encodeURIComponent(tz)}`, { onForbidden });
    const [metric, setMetric] = useState('answers');
    const [answersTab, setAnswersTab] = useState('recent');

    useEffect(() => {
        if (refreshKey) compose.reload(true);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [refreshKey]);

    useEffect(() => {
        if (compose.data) onLoaded?.(compose.data.cachedAt);
    }, [compose.data, onLoaded]);

    const d = compose.data;
    if (!d) return compose.error ? <SectionError error={compose.error} onRetry={compose.reload} /> : <PanelSkeleton />;

    const t = d.tiles;
    const top = d.funnel[0]?.people || 0;
    const chart = CHART.find((c) => c.key === metric);
    const setsTop = d.dropOff[0]?.sets || 0;
    const whyTry = (key) => d.why.tries.find((r) => r.key === key)?.count || 0;
    const fallback = d.health.models.filter((m) => !['exact', 'unknown'].includes(m.key));

    return (
        <div className={`${styles.panel} ${compose.loading ? styles.stale : ''}`}>
            <div className={styles.tiles}>
                <StatTile label="People practicing" accent="var(--bp-pink)" value={fmt(t.writers.value)}>
                    <Delta value={t.writers.value} prev={t.writers.prev} />
                </StatTile>
                <StatTile label="Sets started" accent="var(--bp-pink)" value={fmt(t.sets.value)}>
                    <Delta value={t.sets.value} prev={t.sets.prev} />
                </StatTile>
                <StatTile label="Answers graded" accent="var(--bp-und)" value={fmt(t.answers.value)}>
                    <Delta value={t.answers.value} prev={t.answers.prev} />
                </StatTile>
                <StatTile label="Sets finished" accent="var(--bp-keep)" value={pctOf(t.finishRate)}>
                    <span>of sets got through every sentence · avg {t.avgDone === null ? '–' : t.avgDone.toFixed(1)} done per set</span>
                </StatTile>
                <StatTile label="Average score" accent="var(--bp-flame)" value={score(t.avgScore.value)}>
                    <span>{fmt(t.returning)} came back another day · {pctOf(t.voiceShare)} of answers dictated</span>
                </StatTile>
            </div>

            <section className={styles.card}>
                <header className={styles.cardHead}>
                    <div>
                        <h2>Compose over time</h2>
                        <p>Per day, in your time zone.</p>
                    </div>
                    <div className={styles.segmented} role="tablist" aria-label="Chart metric">
                        {CHART.map((m) => (
                            <button key={m.key} type="button" role="tab" aria-selected={metric === m.key}
                                className={metric === m.key ? styles.segOn : ''} onClick={() => setMetric(m.key)}>
                                {m.label}
                            </button>
                        ))}
                    </div>
                </header>
                <ColumnChart points={d.daily.map((p) => ({ key: p.key, value: p[metric] }))} label={chart.label} color={chart.color} />
            </section>

            <div className={styles.twoCol}>
                <section className={styles.card}>
                    <header className={styles.cardHead}>
                        <div>
                            <h2>Does it work?</h2>
                            <p>
                                Signed-in people at each step in this period.
                                {d.anonVisitors ? ` Signed out: ${fmt(d.anonVisitors)} opened the page, ${fmt(d.signupClicks)} clicked sign up.` : ''}
                            </p>
                        </div>
                    </header>
                    <ul className={styles.funnel}>
                        {d.funnel.map((step) => (
                            <li key={step.key}>
                                <div className={styles.barListHead}>
                                    <span className={styles.barListLabel}>{step.label}</span>
                                    <span className={styles.barListValue}>{fmt(step.people)}<em>{pct(step.people, top)}</em></span>
                                </div>
                                <div className={styles.barTrack}>
                                    <i style={{ width: `${top ? Math.max(step.people ? 1.5 : 0, (step.people / top) * 100) : 0}%`, background: 'var(--bp-pink)' }} />
                                </div>
                            </li>
                        ))}
                    </ul>
                    <h3 className={styles.subHead}>How people got here</h3>
                    <BarList rows={eventRows(d.found.events, 'var(--bp-read)')} empty="No visits tracked yet" />
                </section>

                <section className={styles.card}>
                    <header className={styles.cardHead}>
                        <div>
                            <h2>Where sets stop</h2>
                            <p>Sets that got at least this many sentences done (graded or answer shown).</p>
                        </div>
                    </header>
                    <ul className={styles.funnel}>
                        {d.dropOff.map((step) => (
                            <li key={step.key}>
                                <div className={styles.barListHead}>
                                    <span className={styles.barListLabel}>Sentence {step.key}</span>
                                    <span className={styles.barListValue}>{fmt(step.sets)}<em>{pct(step.sets, t.sets.value)}</em></span>
                                </div>
                                <div className={styles.barTrack}>
                                    <i style={{ width: `${setsTop ? Math.max(step.sets ? 1.5 : 0, (step.sets / Math.max(setsTop, t.sets.value)) * 100) : 0}%`, background: 'var(--bp-und)' }} />
                                </div>
                            </li>
                        ))}
                    </ul>
                    <h3 className={styles.subHead}>How sets ended</h3>
                    <BarList rows={countRows(d.endings, ENDINGS, (k) => ENDING_COLORS[k])} empty="No sets in this period" />
                </section>
            </div>

            <div className={styles.twoCol}>
                <section className={styles.card}>
                    <header className={styles.cardHead}>
                        <div>
                            <h2>How well people write</h2>
                            <p>Scores out of 100 for every graded answer. {fmt(d.scores.mistakes)} mistakes marked{d.scores.mistakesPerAnswer !== null ? `, ${d.scores.mistakesPerAnswer.toFixed(1)} per answer` : ''}.</p>
                        </div>
                    </header>
                    <BarList rows={d.scores.bands.map((b) => ({ key: b.key, label: b.key, value: b.count, color: BAND_COLORS[b.key] }))} empty="No answers yet" />
                    <h3 className={styles.subHead}>What the grader said</h3>
                    <BarList rows={countRows(d.scores.verdicts, VERDICTS, 'var(--bp-read)')} empty="No answers yet" />
                </section>

                <section className={styles.card}>
                    <header className={styles.cardHead}>
                        <div>
                            <h2>What people get wrong</h2>
                            <p>Mistakes the grader marked, by kind. Small notes are left out.</p>
                        </div>
                    </header>
                    <BarList rows={countRows(d.scores.errorTypes, ERRORS, 'var(--bp-rev)')} empty="No mistakes marked yet" />
                    <h3 className={styles.subHead}>Habits</h3>
                    <table className={styles.miniTable}>
                        <tbody>
                            <tr><td>Second and later tries at a sentence</td><td><strong>{fmt(d.habits.retries)}</strong></td></tr>
                            <tr><td>&ldquo;I don&apos;t know&rdquo; (answer shown, no grade used)</td><td><strong>{fmt(d.habits.reveals)}</strong></td></tr>
                            <tr><td>Dictations transcribed</td><td><strong>{fmt(d.habits.dictations)}</strong></td></tr>
                            <tr><td>Audio played</td><td><strong>{fmt(d.habits.audioPlays)}</strong></td></tr>
                            <tr><td>Word-for-word matches (no model call)</td><td><strong>{fmt(d.habits.exactMatches)}</strong></td></tr>
                        </tbody>
                    </table>
                </section>
            </div>

            <section className={styles.card}>
                <header className={styles.cardHead}>
                    <div>
                        <h2>Who practices what</h2>
                        <p>&quot;95+&quot; is the share of answers with nothing left to fix.</p>
                    </div>
                </header>
                <div className={styles.twoCol}>
                    <div>
                        <SplitTable title="By level" rows={d.splits.level} label={(k) => k.charAt(0).toUpperCase() + k.slice(1)} />
                        <SplitTable title="By what they write" rows={d.splits.source} label={(k) => SOURCES[k] || k} />
                        <SplitTable title="By typing or dictating" rows={d.splits.input} label={(k) => INPUTS[k] || k} />
                    </div>
                    <div>
                        <SplitTable title="By plan" rows={d.splits.plan} />
                        <SplitTable title="By language" rows={d.splits.language} label={(k) => languageLabel(k)} />
                    </div>
                </div>
            </section>

            <div className={styles.twoCol}>
                <section className={styles.card}>
                    <header className={styles.cardHead}>
                        <div>
                            <h2>The research card</h2>
                            <p>Open on a first visit, then a one-line bar. {fmt(d.why.firstVisits)} first visits in this period.</p>
                        </div>
                    </header>
                    <BarList rows={eventRows(d.why.events, 'var(--bp-pink)')} empty="Nobody has touched it yet" />
                    <table className={styles.miniTable}>
                        <tbody>
                            <tr><td>Mini quiz: picked the right particle</td><td><strong>{fmt(whyTry('right'))}</strong></td></tr>
                            <tr><td>Mini quiz: picked a wrong one</td><td><strong>{fmt(whyTry('wrong'))}</strong></td></tr>
                        </tbody>
                    </table>
                    <h3 className={styles.subHead}>Setting up</h3>
                    <BarList rows={eventRows(d.setup, 'var(--bp-und)')} empty="Nothing yet" />
                </section>

                <section className={styles.card}>
                    <header className={styles.cardHead}>
                        <div>
                            <h2>During and after a set</h2>
                            <p>The buttons people use while writing, and what they do with the results.</p>
                        </div>
                    </header>
                    <BarList rows={eventRows(d.practice, 'var(--bp-keep)')} empty="Nothing yet" />
                    <h3 className={styles.subHead}>After the set</h3>
                    <BarList rows={eventRows(d.after, 'var(--bp-read)')} empty="Nothing yet" />
                </section>
            </div>

            <div className={styles.twoCol}>
                <section className={styles.card}>
                    <header className={styles.cardHead}>
                        <div>
                            <h2>Paying for it</h2>
                            <p>Free accounts get a few graded answers a week, then the upgrade ask.</p>
                        </div>
                    </header>
                    <table className={styles.miniTable}>
                        <tbody>
                            <tr><td>People practicing on a paid plan now</td><td><strong>{fmt(d.money.paidWriters)}</strong> of {fmt(t.writers.value)}</td></tr>
                            <tr><td>Started free, paying now</td><td><strong>{fmt(d.money.upgradedAfterPracticing)}</strong></td></tr>
                            <tr><td>Free accounts practicing</td><td><strong>{fmt(d.money.free.people)}</strong> · typically {fmt(d.money.free.medianAnswers)} answers each</td></tr>
                            <tr><td>Free accounts that used all {d.money.free.limit} (or more) in this period</td><td><strong>{fmt(d.money.free.usedFullAllowance)}</strong></td></tr>
                            <tr><td>Ran out of graded answers (people)</td><td><strong>{fmt(d.money.limitPeople)}</strong></td></tr>
                            <tr><td>Answers refused at the limit</td><td><strong>{fmt(d.money.limitHits)}</strong></td></tr>
                            <tr><td>Saw the out-of-answers card</td><td><strong>{fmt(d.money.limitViews)}</strong></td></tr>
                            <tr><td>Upgrade clicks from Compose</td><td><strong>{fmt(d.money.upgradeClicks)}</strong></td></tr>
                        </tbody>
                    </table>
                </section>

                <section className={styles.card}>
                    <header className={styles.cardHead}>
                        <div>
                            <h2>Where people find Compose</h2>
                            <p>Each place Compose is offered: who saw it and who pressed it. The sidebar and the link after a breakdown are always on screen, so they only count presses.</p>
                        </div>
                    </header>
                    {d.found.entry?.length ? (
                        <table className={styles.miniTable}>
                            <thead><tr><th>Place</th><th>Saw it</th><th>Pressed it</th><th>Rate</th></tr></thead>
                            <tbody>
                                {d.found.entry.map((r) => (
                                    <tr key={r.key}>
                                        <td>{WHERE[r.key] || r.key}</td>
                                        <td>{r.viewers === null ? '–' : fmt(r.viewers)}</td>
                                        <td><strong>{fmt(r.clickers)}</strong></td>
                                        <td>{r.viewers ? pctOf(r.clickers / r.viewers) : '–'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : <p className={styles.muted}>Nobody has pressed a link to Compose in this period.</p>}
                    <h3 className={styles.subHead}>Visits to the Compose page came from</h3>
                    <BarList rows={countRows(d.found.from, FROM, 'var(--bp-purple)')} empty="No visits tracked yet" />
                </section>

                <section className={styles.card}>
                    <header className={styles.cardHead}>
                        <div>
                            <h2>Speed and problems</h2>
                            <p>How long people wait, and what failed.</p>
                        </div>
                    </header>
                    <table className={styles.miniTable}>
                        <tbody>
                            <tr><td>Grading time, typical</td><td><strong>{secs(d.health.gradeMedianMs)}</strong></td></tr>
                            <tr><td>Grading time, slowest 10%</td><td><strong>{secs(d.health.gradeP90Ms)}</strong> or more</td></tr>
                            <tr><td>Start to first sentence, typical</td><td><strong>{secs(d.health.firstSentenceMedianMs)}</strong></td></tr>
                            <tr><td>Start to first sentence, slowest 10%</td><td><strong>{secs(d.health.firstSentenceP90Ms)}</strong> or more</td></tr>
                            <tr><td>Starts that used a set written ahead</td><td><strong>{fmt(d.health.startsInstant)}</strong> of {fmt(d.health.startsInstant + d.health.startsWritten)}</td></tr>
                            <tr><td>Sets written ahead and never used</td><td><strong>{fmt(d.health.unusedReady)}</strong></td></tr>
                            <tr><td>Grading failed</td><td><strong>{fmt(d.health.gradeFailed)}</strong></td></tr>
                            <tr><td>Dictation failed</td><td><strong>{fmt(d.health.dictationFailed)}</strong></td></tr>
                            <tr><td>Microphone blocked</td><td><strong>{fmt(d.health.micDenied)}</strong></td></tr>
                            {d.health.setFailed.map((r) => (
                                <tr key={r.key}><td>{FAILS[r.key] || r.key}</td><td><strong>{fmt(r.count)}</strong></td></tr>
                            ))}
                        </tbody>
                    </table>
                    <h3 className={styles.subHead}>Which model graded</h3>
                    <BarList rows={fallback.map((m) => ({ key: m.key, label: m.key, value: m.count, color: 'var(--bp-gray)' }))} empty="No model calls yet" />
                </section>
            </div>

            <section className={styles.card}>
                <header className={styles.cardHead}>
                    <div>
                        <h2>Read the answers</h2>
                        <p>What people were asked, what they wrote, and what the grader said. Click a row for the learner.</p>
                    </div>
                    <div className={styles.segmented} role="tablist" aria-label="Which answers">
                        <button type="button" role="tab" aria-selected={answersTab === 'recent'} className={answersTab === 'recent' ? styles.segOn : ''} onClick={() => setAnswersTab('recent')}>Latest</button>
                        <button type="button" role="tab" aria-selected={answersTab === 'low'} className={answersTab === 'low' ? styles.segOn : ''} onClick={() => setAnswersTab('low')}>Scored under 60</button>
                    </div>
                </header>
                <AnswerTable rows={answersTab === 'recent' ? d.recentAnswers : d.lowAnswers} onOpenUser={onOpenUser}
                    empty={answersTab === 'recent' ? 'No answers in this period.' : 'No low scores in this period.'} />
            </section>

            <section className={styles.card}>
                <header className={styles.cardHead}>
                    <div>
                        <h2>Who practices the most</h2>
                        <p>By graded answers in this period. Click a row for the learner.</p>
                    </div>
                </header>
                {d.topWriters.length ? (
                    <div className={styles.tableWrap}>
                        <table className={styles.table}>
                            <thead><tr><th>Learner</th><th>Plan</th><th>Answers</th><th>Sets</th><th>Finished</th><th>Avg score</th><th>Dictated</th><th>Days</th><th>Last answer</th></tr></thead>
                            <tbody>
                                {d.topWriters.map((u) => (
                                    <tr key={u.userId} className={styles.clickRow} tabIndex={0}
                                        onClick={() => onOpenUser(u.userId)}
                                        onKeyDown={(ev) => { if (ev.key === 'Enter') onOpenUser(u.userId); }}>
                                        <td><strong>{u.name}</strong><span className={styles.muted}>{u.email}</span></td>
                                        <td><span className={`${styles.chip} ${u.tier ? styles.chipPaid : ''}`}>{TIERS[u.tier] || 'Free'}</span></td>
                                        <td className={styles.num}>{fmt(u.answers)}</td>
                                        <td className={styles.num}>{fmt(u.sets)}</td>
                                        <td className={styles.num}>{fmt(u.finished)}</td>
                                        <td className={styles.num}>{score(u.avgScore)}</td>
                                        <td className={styles.num}>{fmt(u.voice)}</td>
                                        <td className={styles.num}>{fmt(u.days)}</td>
                                        <td>{timeAgo(u.last)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : <p className={styles.empty}>Nobody has practiced yet in this period.</p>}
            </section>

            <section className={styles.card}>
                <header className={styles.cardHead}>
                    <div>
                        <h2>Recent sets</h2>
                        <p>Click a row for the learner.</p>
                    </div>
                </header>
                {d.recentSets.length ? (
                    <div className={styles.tableWrap}>
                        <table className={styles.table}>
                            <thead><tr><th>When</th><th>Learner</th><th>Setup</th><th>Graded</th><th>Answer shown</th><th>Avg score</th><th>Ended</th></tr></thead>
                            <tbody>
                                {d.recentSets.map((s) => (
                                    <tr key={s.setId} className={styles.clickRow} tabIndex={0}
                                        onClick={() => onOpenUser(s.userId)}
                                        onKeyDown={(ev) => { if (ev.key === 'Enter') onOpenUser(s.userId); }}>
                                        <td>{timeAgo(s.startedAt)}</td>
                                        <td><strong>{s.name}</strong><span className={styles.muted}>{TIERS[s.tier] || 'Free'}</span></td>
                                        <td>{SOURCES[s.source] || s.source}<span className={styles.muted}>{languageLabel(s.language)} · {s.level}</span></td>
                                        <td className={styles.num}>{s.answered}/{s.size}</td>
                                        <td className={styles.num}>{fmt(s.reveals)}</td>
                                        <td className={styles.num}>{score(s.avgScore)}</td>
                                        <td>{ENDINGS[s.ended] || s.ended}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : <p className={styles.empty}>No sets in this period.</p>}
            </section>
        </div>
    );
}
