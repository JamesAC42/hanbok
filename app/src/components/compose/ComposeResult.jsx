'use client';
import { useRef, useState } from 'react';
import { insertedRuns, markedSegments, sameSentence } from '@/lib/composeDiff';
import styles from '@/styles/pages/compose.module.scss';
import { composeEvent } from '@/lib/composeEvents';

export const TYPE_LABELS = {
    particle: 'Particle', conjugation: 'Verb ending', tense: 'Tense', politeness: 'Politeness', word_choice: 'Word choice',
    spelling: 'Spelling', word_order: 'Word order', missing: 'Missing piece', extra: 'Extra word', spacing: 'Spacing', meaning: 'Meaning', other: 'Grammar',
};

const TONE = { perfect: 'und', great: 'und', close: 'keep', partial: 'flame', off: 'rev', wrong_language: 'rev' };

function ScoreRing({ score, tone }) {
    const pct = Math.max(0, Math.min(100, score));
    return (
        <div className={styles.ring} data-tone={tone} style={{ '--pct': `${pct}%` }} role="img" aria-label={`Score ${score} out of 100`}>
            <span>{score}</span>
        </div>
    );
}

function Diffed({ from, to, kind }) {
    return insertedRuns(from, to).map((r, i) => (r.added ? <mark key={i} className={styles[`diff_${kind}`]}>{r.text}</mark> : <span key={i}>{r.text}</span>));
}

export function PlayButton({ attemptId, which, promptId, refIndex = 0, label = 'Play' }) {
    const [state, setState] = useState('idle');
    const cache = useRef(null);
    const audio = useRef(null);
    const play = async () => {
        try {
            setState('loading');
            if (!cache.current) {
                const r = await fetch('/api/compose/audio', {
                    method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(promptId ? { promptId, ref: refIndex } : { attemptId, which }),
                });
                const d = await r.json();
                if (!d.success) throw new Error();
                cache.current = d.url;
            }
            audio.current?.pause();
            audio.current = new Audio(cache.current);
            audio.current.onended = () => setState('idle');
            setState('playing');
            await audio.current.play();
        } catch {
            setState('error');
        }
    };
    return (
        <button type="button" className={styles.playBtn} onClick={play} disabled={(!attemptId && !promptId) || state === 'loading'} aria-label={`${label} audio`} data-state={state}>
            {state === 'loading' ? <span className={styles.spinner} aria-hidden="true" /> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.2-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" fill="currentColor" /></svg>}
        </button>
    );
}

export default function ComposeResult({ attempt, language, prompt, compact = false }) {
    const { result, answer, attemptId } = attempt;
    const fc = styles.tl;
    const tone = TONE[result.verdict] || 'keep';
    const errors = result.errors || [];
    const real = errors.filter((e) => e.severity === 'error');
    const segments = markedSegments(answer, errors);
    const showFixed = !sameSentence(result.corrected, answer);
    const showNative = result.natural && !sameSentence(result.natural, result.corrected);

    return (
        <div className={`${styles.result} bp-motion`} data-tone={tone} data-compact={compact ? 'y' : 'n'}>
            <div className={styles.resultHead}>
                <ScoreRing score={result.score} tone={tone} />
                <div className={styles.resultHeadText}>
                    <h2 className={styles.headline}>{result.headline || 'Graded'}</h2>
                    {result.summary && <p className={styles.summary}>{result.summary}</p>}
                </div>
            </div>

            {!compact && <div className={styles.meters}>
                <div className={styles.meterTile} data-ok={result.meaning?.ok ? 'yes' : 'no'}>
                    <span className={styles.label}>Meaning</span>
                    <b>{result.meaning?.ok ? 'Comes through' : 'Got lost'}</b>
                    {result.meaning?.note && !result.exact && <small>{result.meaning.note}</small>}
                </div>
                <div className={styles.meterTile} data-ok={real.length === 0 ? 'yes' : real.length <= 1 ? 'mid' : 'no'}>
                    <span className={styles.label}>Grammar</span>
                    <b>{real.length === 0 ? 'Clean' : `${real.length} ${real.length === 1 ? 'slip' : 'slips'}`}</b>
                </div>
                <div className={styles.meterTile} data-ok={result.naturalness?.rating >= 4 ? 'yes' : result.naturalness?.rating >= 3 ? 'mid' : 'no'}>
                    <span className={styles.label}>Sounds</span>
                    <b>{result.naturalness?.label || '—'}</b>
                    <span className={styles.dots} aria-label={`${result.naturalness?.rating} of 5`}>
                        {[1, 2, 3, 4, 5].map((n) => <i key={n} data-on={n <= (result.naturalness?.rating || 0) ? 'y' : 'n'} />)}
                    </span>
                    {result.naturalness?.note && <small>{result.naturalness.note}</small>}
                </div>
            </div>}

            <section className={styles.paper} aria-label="Your answer, marked">
                <span className={styles.label}>Your answer{attempt.input === 'voice' ? ' (spoken)' : ''}</span>
                <p className={`${styles.markedText} ${fc}`}>
                    {segments.map((s, i) => (s.error ? (
                        <span key={i} className={styles.mark} data-sev={s.error.severity}>
                            {s.text}<sup className={styles.markNum} data-sev={s.error.severity}>{s.error.n}</sup>
                        </span>
                    ) : <span key={i}>{s.text}</span>))}
                </p>
            </section>

            {errors.length > 0 && (
                <ol className={styles.errorList}>
                    {errors.map((e) => (
                        <li key={e.n} className={styles.errorCard} data-sev={e.severity}>
                            <div className={styles.errorTop}>
                                <span className={styles.markNum} data-sev={e.severity}>{e.n}</span>
                                <span className={styles.typePill} data-sev={e.severity}>{e.severity === 'style' ? 'More natural' : TYPE_LABELS[e.type] || 'Grammar'}</span>
                            </div>
                            <p className={`${styles.fixLine} ${fc}`}>
                                <span className={styles.fixWrong}>{e.wrong || '—'}</span>
                                <span className={styles.arrow} aria-hidden="true">→</span>
                                <span className={styles.fixRight}>{e.fix}</span>
                            </p>
                            <p className={styles.why}>{e.explanation}</p>
                        </li>
                    ))}
                </ol>
            )}

            <section className={styles.ladder} aria-label="Versions">
                <div className={styles.rung}>
                    <span className={styles.rungLabel}>Yours</span>
                    <span className={`${styles.rungText} ${styles.rungMuted} ${fc}`}>{answer}</span>
                </div>
                {showFixed && (
                    <div className={styles.rung}>
                        <span className={styles.rungLabel} data-tone="und">Fixed</span>
                        <span className={`${styles.rungText} ${fc}`}><Diffed from={answer} to={result.corrected} kind="fix" /></span>
                        <PlayButton attemptId={attemptId} which="corrected" />
                    </div>
                )}
                {(showNative || !showFixed) && result.natural && (
                    <div className={styles.rung}>
                        <span className={styles.rungLabel} data-tone="read">How a native says it</span>
                        <span className={styles.rungStack}>
                            <span className={`${styles.rungText} ${fc}`}><Diffed from={result.corrected || answer} to={result.natural} kind="native" /></span>
                            {result.naturalRomanization && <small className={styles.roman}>{result.naturalRomanization}</small>}
                        </span>
                        <PlayButton attemptId={attemptId} which="natural" />
                        <a className={styles.playBtn} href={`/analyze?text=${encodeURIComponent(result.natural)}`} target="_blank" rel="noopener" aria-label="Break it down in the analyzer" title="Break it down" onClick={() => composeEvent('breakdown_click', { where: 'result' })}>
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9.5 3a6.5 6.5 0 0 1 5.25 10.33l5.46 5.46a1 1 0 0 1-1.42 1.42l-5.46-5.46A6.5 6.5 0 1 1 9.5 3Zm0 2a4.5 4.5 0 1 0 0 9a4.5 4.5 0 0 0 0-9Z" /></svg>
                        </a>
                    </div>
                )}
                {result.alternatives?.map((alt, i) => (
                    <div className={styles.rung} key={alt}>
                        <span className={styles.rungLabel}>Also natural</span>
                        <span className={`${styles.rungText} ${fc}`}>{alt}</span>
                        <PlayButton attemptId={attemptId} which={`alt${i}`} />
                    </div>
                ))}
            </section>

            {result.nailed?.length > 0 && (
                <div className={styles.nailed}>
                    <span className={styles.label}>You nailed</span>
                    <ul>{result.nailed.map((n) => <li key={n}>✓ {n}</li>)}</ul>
                </div>
            )}
            {prompt?.source === 'mine' && attempt.references?.[0] && !sameSentence(attempt.references[0], result.natural) && (
                <p className={styles.originalNote}>
                    The sentence you broke down: <span className={fc}>{attempt.references[0]}</span>
                </p>
            )}
        </div>
    );
}
