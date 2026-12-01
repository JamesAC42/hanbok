'use client';
import { useState } from 'react';
import Link from 'next/link';
import ComposeResult, { PlayButton, TYPE_LABELS } from './ComposeResult';
import styles from '@/styles/pages/compose.module.scss';
import { composeEvent } from '@/lib/composeEvents';

export const analyzeHref = (text) => `/analyze?text=${encodeURIComponent(text || '')}`;

const lastOf = (it) => it.attempts[it.attempts.length - 1];
const scoreTone = (s) => (s >= 85 ? 'und' : s >= 65 ? 'keep' : 'rev');

export function setStats(items) {
    const graded = items.filter((it) => it.attempts.length);
    const best = graded.map((it) => Math.max(...it.attempts.map((a) => a.result.score)));
    const avg = best.length ? Math.round(best.reduce((s, x) => s + x, 0) / best.length) : null;
    const types = {};
    graded.forEach((it) => (lastOf(it).result.errors || []).forEach((e) => {
        if (e.severity === 'error') types[e.type] = (types[e.type] || 0) + 1;
    }));
    return { graded, avg, top: Object.entries(types).sort((a, b) => b[1] - a[1]).slice(0, 3) };
}

// Every sentence in a set, each one opening to its full graded result, so a
// finished (or old) set is something to study, not just a score.
export function SentenceList({ items, language, openFirst = false, setId = null }) {
    const firstWithMistakes = items.findIndex((it) => it.attempts.length && lastOf(it).result.score < 95);
    const [open, setOpen] = useState(openFirst && firstWithMistakes >= 0 ? items[firstWithMistakes].prompt.promptId : null);
    return (
        <ol className={styles.reviewList}>
            {items.map((it, i) => {
                const last = lastOf(it);
                const isOpen = open === it.prompt.promptId;
                const refs = it.revealed || it.references || [];
                const target = last ? last.result.natural || last.answer : refs[0];
                const answered = !!last;
                const tone = !answered ? 'skip' : scoreTone(last.result.score);
                const status = answered ? last.result.score : it.revealed ? 'Shown' : 'Skipped';
                return (
                    <li key={it.prompt.promptId} className={styles.reviewItem} data-open={isOpen ? 'y' : 'n'} data-tone={tone}>
                        <button type="button" className={styles.reviewRow} onClick={() => { if (!isOpen) composeEvent('sentence_open', { n: i + 1 }, setId); setOpen(isOpen ? null : it.prompt.promptId); }} aria-expanded={isOpen}>
                            <span className={styles.summaryNum}>{i + 1}</span>
                            <span className={styles.summaryText}>
                                <span>{it.prompt.native}</span>
                                {answered && <small className={`${styles.tl} ${styles.reviewYours}`}>{last.answer}</small>}
                                {target && <small className={`${styles.tl} ${styles.reviewNative}`}>{target}</small>}
                            </span>
                            <span className={styles.summaryPts} data-tone={tone}>{status}</span>
                            <span className={styles.chev} aria-hidden="true">{isOpen ? '−' : '+'}</span>
                        </button>
                        {isOpen && (
                            <div className={styles.reviewBody}>
                                {answered ? (
                                    <ComposeResult attempt={last} language={language} prompt={it.prompt} compact />
                                ) : refs.length ? (
                                    <div className={styles.ladder}>
                                        {refs.map((r, k) => (
                                            <div key={r} className={styles.rung} data-kind={k === 0 ? 'native' : 'alt'}>
                                                <span className={styles.rungLabel}>{k === 0 ? 'How a native says it' : 'Also natural'}</span>
                                                <span className={`${styles.rungText} ${styles.tl}`}>{r}</span>
                                                <PlayButton promptId={it.prompt.promptId} refIndex={k} label={k === 0 ? 'Native' : 'Alternative'} />
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className={styles.reviewHint}>The answer shows here once this set is finished.</p>
                                )}
                                {!answered && refs.length > 0 && <p className={styles.reviewHint}>{it.revealed ? 'You asked to see this one.' : 'You skipped this one.'} Say it out loud a couple of times, then break it down to see how it is built.</p>}
                                {target && (
                                    <div className={styles.reviewActions}>
                                        <a className={styles.ghostBtn} href={analyzeHref(target)} target="_blank" rel="noopener" onClick={() => composeEvent('breakdown_click', { where: 'summary' }, setId)}>Break it down</a>
                                        {answered && it.attempts.length > 1 && <span className={styles.reviewTries}>{it.attempts.length} tries · best {Math.max(...it.attempts.map((a) => a.result.score))}</span>}
                                    </div>
                                )}
                            </div>
                        )}
                    </li>
                );
            })}
        </ol>
    );
}

const headline = (avg, graded, size) => {
    if (avg == null) return 'Set ended early';
    if (graded < size / 2) return 'A short set';
    return avg >= 90 ? 'Outstanding set' : avg >= 75 ? 'Strong set' : avg >= 55 ? 'Good work' : 'Every rep counts';
};

export default function ComposeSummary({ items, language, onAgain, onSetup, title, setId = null }) {
    const { graded, avg, top } = setStats(items);
    const size = items.length;
    const mistakes = graded.reduce((n, it) => n + (lastOf(it).result.errors || []).filter((e) => e.severity === 'error').length, 0);
    const skipped = size - graded.length;
    return (
        <section className={`${styles.summaryCard} bp-motion`}>
            <div className={styles.summaryHead}>
                <img src={avg != null && avg >= 80 ? '/images/mascot/magpie-celebrate.webp' : '/images/mascot/magpie-study.webp'} alt="" className={styles.summaryBird} />
                <div>
                    <span className={styles.label}>{title || 'Set complete'}</span>
                    <h2 className={styles.title}>{headline(avg, graded.length, size)}</h2>
                    <p className={styles.summaryScore}>
                        {avg == null
                            ? 'Nothing was graded, but every sentence and its answer is below to study.'
                            : `You answered ${graded.length} of ${size}. Open any sentence to see what to fix.`}
                    </p>
                </div>
            </div>

            <div className={styles.statRow}>
                <div className={styles.statTile} data-tone={avg == null ? 'skip' : scoreTone(avg)}>
                    <b>{avg ?? '–'}</b><span>Average score</span>
                </div>
                <div className={styles.statTile}><b>{graded.length}/{size}</b><span>Answered</span></div>
                <div className={styles.statTile} data-tone={mistakes ? 'rev' : 'und'}><b>{mistakes}</b><span>{mistakes === 1 ? 'Mistake' : 'Mistakes'}</span></div>
                <div className={styles.statTile}><b>{skipped}</b><span>Skipped or shown</span></div>
            </div>

            {top.length > 0 && (
                <div className={styles.workOn}>
                    <span className={styles.label}>Work on next</span>
                    <div>{top.map(([t, n]) => <span key={t} className={styles.typePill} data-sev="error">{TYPE_LABELS[t] || t} ×{n}</span>)}</div>
                    <small>Your next set of new sentences brings these back.</small>
                </div>
            )}

            <h3 className={styles.reviewTitle}>Sentence by sentence</h3>
            <SentenceList items={items} language={language} openFirst setId={setId} />
            {(onAgain || onSetup) && (
                <div className={styles.limitActions}>
                    {onAgain && <button type="button" className={styles.checkBtn} onClick={onAgain}>Start another set</button>}
                    {onSetup && <button type="button" className={styles.ghostBtn} onClick={onSetup}>Back to Compose</button>}
                </div>
            )}
        </section>
    );
}

export function SetHistory({ sets, onResume, summary }) {
    const [all, setAll] = useState(false);
    if (!sets?.length) return null;
    const shown = all ? sets : sets.slice(0, 4);
    const SOURCE = { level: 'New sentences', grammar: 'Saved grammar', mine: 'My sentences' };
    return (
        <section className={styles.history}>
            <div className={styles.historyHead}>
                <h2 className={styles.sectionTitle}>Your practice</h2>
                <span className={styles.label}>{sets.length} {sets.length === 1 ? 'set' : 'sets'}</span>
            </div>
            {summary && <p className={styles.historySub}>{summary}</p>}
            <ul className={styles.historyList}>
                {shown.map((s) => {
                    const when = new Date(s.startedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
                    const inner = (
                        <>
                            <span className={styles.historyScore} data-tone={s.avgScore == null ? 'skip' : scoreTone(s.avgScore)}>{s.avgScore ?? '–'}</span>
                            <span className={styles.historyText}>
                                <b>{SOURCE[s.source] || 'Set'}</b>
                                <small>{s.source !== 'mine' && s.level ? `${s.level[0].toUpperCase()}${s.level.slice(1)} · ` : ''}{when} · {s.answered}/{s.size} done{s.mistakes ? ` · ${s.mistakes} to review` : ''}</small>
                            </span>
                            <span className={styles.historyGo}>{s.status === 'active' ? 'Resume' : 'Review'} →</span>
                        </>
                    );
                    return (
                        <li key={s.setId}>
                            {s.status === 'active' && onResume
                                ? <button type="button" className={styles.historyRow} onClick={onResume}>{inner}</button>
                                : <Link className={styles.historyRow} href={`/compose/set/${s.setId}`}>{inner}</Link>}
                        </li>
                    );
                })}
            </ul>
            {!all && sets.length > shown.length && (
                <button type="button" className={styles.linkBtn} onClick={() => { composeEvent('history_show_all'); setAll(true); }}>Show all {sets.length} sets</button>
            )}
        </section>
    );
}
