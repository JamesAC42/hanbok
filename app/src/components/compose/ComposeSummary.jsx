'use client';
import { useState } from 'react';
import Link from 'next/link';
import ComposeResult, { TYPE_LABELS } from './ComposeResult';
import styles from '@/styles/pages/compose.module.scss';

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
export function SentenceList({ items, language, openFirst = false }) {
    const firstWithMistakes = items.findIndex((it) => it.attempts.length && lastOf(it).result.score < 95);
    const [open, setOpen] = useState(openFirst && firstWithMistakes >= 0 ? items[firstWithMistakes].prompt.promptId : null);
    return (
        <ol className={styles.reviewList}>
            {items.map((it, i) => {
                const last = lastOf(it);
                const isOpen = open === it.prompt.promptId;
                const target = last ? last.result.natural || last.answer : (it.revealed || it.references || [])[0];
                const answered = !!last;
                return (
                    <li key={it.prompt.promptId} className={styles.reviewItem} data-open={isOpen ? 'y' : 'n'}>
                        <button type="button" className={styles.reviewRow} onClick={() => setOpen(isOpen ? null : it.prompt.promptId)} aria-expanded={isOpen}>
                            <span className={styles.summaryNum}>{i + 1}</span>
                            <span className={styles.summaryText}>
                                <span>{it.prompt.native}</span>
                                {answered && <small className={`${styles.tl} ${styles.reviewYours}`}>{last.answer}</small>}
                                {target && <small className={`${styles.tl} ${styles.reviewNative}`}>{target}</small>}
                            </span>
                            <span className={styles.summaryPts} data-tone={!answered ? 'skip' : scoreTone(last.result.score)}>
                                {answered ? last.result.score : it.revealed ? 'shown' : 'skip'}
                            </span>
                            <span className={styles.chev} aria-hidden="true">{isOpen ? '−' : '+'}</span>
                        </button>
                        {isOpen && (
                            <div className={styles.reviewBody}>
                                {answered ? (
                                    <ComposeResult attempt={last} language={language} prompt={it.prompt} compact />
                                ) : (
                                    <div className={styles.revealCard}>
                                        <span className={styles.label}>How to say it</span>
                                        {(it.revealed || it.references || []).map((r, k) => <p key={r} className={`${styles.tl} ${k === 0 ? styles.revealMain : styles.revealAlt}`}>{r}</p>)}
                                    </div>
                                )}
                                {target && (
                                    <div className={styles.reviewActions}>
                                        <a className={styles.ghostBtn} href={analyzeHref(target)} target="_blank" rel="noopener">🔍 Break it down</a>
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

export default function ComposeSummary({ items, language, onAgain, onSetup, title }) {
    const { graded, avg, top } = setStats(items);
    return (
        <section className={`${styles.summaryCard} bp-motion`}>
            <div className={styles.summaryHead}>
                <img src={avg != null && avg >= 80 ? '/images/mascot/magpie-celebrate.webp' : '/images/mascot/magpie-study.webp'} alt="" className={styles.summaryBird} />
                <div>
                    <span className={styles.label}>{title || 'Set complete'}</span>
                    <h2 className={styles.title}>{avg == null ? 'Nothing graded yet' : avg >= 90 ? 'Outstanding set!' : avg >= 75 ? 'Strong set!' : avg >= 55 ? 'Good work' : 'Every rep counts'}</h2>
                    {avg != null && <p className={styles.summaryScore}>Average <b>{avg}</b> across {graded.length} {graded.length === 1 ? 'sentence' : 'sentences'}</p>}
                </div>
            </div>
            {top.length > 0 && (
                <p className={styles.summaryWeak}>
                    Watch out for: {top.map(([t, n]) => <span key={t} className={styles.typePill} data-sev="error">{TYPE_LABELS[t] || t} ×{n}</span>)}
                    <br /><small>Your next fresh set brings these back so they stick.</small>
                </p>
            )}
            <p className={styles.reviewHint}>Tap any sentence to see your marked answer, the fixes and how a native says it.</p>
            <SentenceList items={items} language={language} openFirst />
            {(onAgain || onSetup) && (
                <div className={styles.limitActions}>
                    {onAgain && <button type="button" className={styles.checkBtn} onClick={onAgain}>Next set</button>}
                    {onSetup && <button type="button" className={styles.ghostBtn} onClick={onSetup}>Back to Write it</button>}
                </div>
            )}
        </section>
    );
}

export function SetHistory({ sets, onResume }) {
    const [all, setAll] = useState(false);
    if (!sets?.length) return null;
    const shown = all ? sets : sets.slice(0, 4);
    const SOURCE = { level: 'Fresh', grammar: 'Grammar', mine: 'Rebuild' };
    return (
        <section className={styles.history}>
            <div className={styles.historyHead}>
                <h2 className={styles.sectionTitle}>Your practice</h2>
                <span className={styles.label}>{sets.length} {sets.length === 1 ? 'set' : 'sets'}</span>
            </div>
            <ul className={styles.historyList}>
                {shown.map((s) => {
                    const when = new Date(s.startedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
                    const inner = (
                        <>
                            <span className={styles.historyScore} data-tone={s.avgScore == null ? 'skip' : scoreTone(s.avgScore)}>{s.avgScore ?? '–'}</span>
                            <span className={styles.historyText}>
                                <b>{when} · {SOURCE[s.source] || 'Set'}{s.source !== 'mine' ? ` · ${s.level}` : ''}</b>
                                <small>{s.answered} of {s.size} answered{s.mistakes ? ` · ${s.mistakes} ${s.mistakes === 1 ? 'mistake' : 'mistakes'} to review` : ''}</small>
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
                <button type="button" className={styles.linkBtn} onClick={() => setAll(true)}>Show all {sets.length} sets</button>
            )}
        </section>
    );
}
