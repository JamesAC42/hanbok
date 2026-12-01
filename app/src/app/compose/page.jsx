'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Dashboard from '@/components/Dashboard';
import ComposeAnswer, { GradingCard } from '@/components/compose/ComposeAnswer';
import ComposeResult, { TYPE_LABELS } from '@/components/compose/ComposeResult';
import ComposeSummary, { SetHistory } from '@/components/compose/ComposeSummary';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { readSetStream } from '@/lib/composeStream';
import styles from '@/styles/pages/compose.module.scss';

const LEVELS = [
    { id: 'beginner', label: 'Beginner' },
    { id: 'intermediate', label: 'Intermediate' },
    { id: 'advanced', label: 'Advanced' },
];
const SOURCES = [
    { id: 'level', icon: '✨', title: 'Fresh sentences', body: 'Written for your level, with the words you saved and the mistakes you keep making.' },
    { id: 'grammar', icon: '🧠', title: 'Grammar I saved', body: 'One sentence for each grammar point in My grammar, so you use it yourself.', needs: 'grammar' },
    { id: 'mine', icon: '🔁', title: 'Rebuild my sentences', body: 'Sentences you broke down before, shown as the translation. Can you put them back together?', needs: 'mine' },
];
const PLAN_NAMES = ['Free', 'Basic', 'Plus'];
const ART = { ja: 'ja' };

const languageName = (code) => {
    try { return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) || code; } catch { return code; }
};
const shortDate = (d) => new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const store = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
const post = (url, body) => fetch(url, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .then(async (r) => ({ status: r.status, ...(await r.json().catch(() => ({ success: false }))) }));
const getJson = (url) => fetch(url, { credentials: 'include' }).then((r) => r.json()).catch(() => ({}));

function Allowance({ allowance }) {
    if (!allowance) return null;
    const per = allowance.windowDays === 7 ? 'week' : 'month';
    return (
        <div className={styles.allowance}>
            <div className={styles.allowanceHead}>
                <strong>{allowance.left} of {allowance.checks} graded answers left</strong>
                <span>{PLAN_NAMES[allowance.tier]} · per {per}</span>
            </div>
            <div className={styles.bar}><i style={{ width: `${Math.min(100, (allowance.left / Math.max(1, allowance.checks)) * 100)}%` }} /></div>
        </div>
    );
}

function LimitCard({ allowance, onBack }) {
    const free = (allowance?.tier || 0) === 0;
    return (
        <section className={`${styles.limitCard} bp-motion`}>
            <img src="/images/mascot/magpie-think.webp" alt="" />
            <h2>You&apos;ve used your graded answers{free ? ' for this week' : ''}</h2>
            <p>
                {allowance?.tier === 2
                    ? `They come back as older answers roll off${allowance?.resetsAt ? `, starting ${shortDate(allowance.resetsAt)}` : ''}.`
                    : `Free accounts get ${allowance?.checks || 5} a week${allowance?.resetsAt ? `; more come back ${shortDate(allowance.resetsAt)}` : ''}. Plus gets practically unlimited grading, plus every other Plus tool.`}
            </p>
            <div className={styles.limitActions}>
                {allowance?.tier !== 2 && <Link className={styles.checkBtn} href="/pricing?from=compose">See Plus</Link>}
                <button type="button" className={styles.ghostBtn} onClick={onBack}>Back</button>
            </div>
        </section>
    );
}

function Hero({ lang, langName, nativeName }) {
    const art = ART[lang] || 'ko';
    return (
        <header className={styles.heroArt}>
            <picture>
                <source media="(max-width: 725px)" srcSet={`/images/compose/${art}-phone.webp`} />
                <img src={`/images/compose/${art}-desk.webp`} alt="" className={styles.heroImg} />
            </picture>
            <div className={styles.heroCopy}>
                <span className={styles.heroKicker}>Write it</span>
                <h1 className={styles.heroTitle}>Say it in {langName}, your way</h1>
                <p className={styles.heroDek}>
                    Get a sentence in {nativeName}. Type it or say it in {langName}. Every particle and ending gets checked,
                    and you see how a native speaker would say it.
                </p>
            </div>
        </header>
    );
}

function ResumeCard({ set, onResume, onDrop }) {
    const answered = set.items.filter((it) => it.attempts.length).length;
    const next = set.items.find((it) => !it.attempts.length && !it.revealed);
    return (
        <section className={`${styles.resumeCard} bp-motion`}>
            <div className={styles.resumeBody}>
                <span className={styles.label}>Set in progress</span>
                <strong>{set.done} of {set.size} done{answered ? ` · ${answered} graded` : ''}</strong>
                {next && <p>Next up: “{next.prompt.native}”</p>}
                <div className={styles.resumeBar}><i style={{ width: `${(set.done / Math.max(1, set.size)) * 100}%` }} /></div>
            </div>
            <div className={styles.resumeActions}>
                <button type="button" className={styles.checkBtn} onClick={onResume}>Resume</button>
                <button type="button" className={styles.linkBtn} onClick={onDrop}>End it, see results</button>
            </div>
        </section>
    );
}

export default function ComposePage() {
    const { isAuthenticated } = useAuth();
    const { language, nativeLanguage } = useLanguage();
    const lang = language || 'ko';
    const native = nativeLanguage || 'en';
    const langName = languageName(lang);

    const [data, setData] = useState(null);
    const [level, setLevel] = useState('beginner');
    const [source, setSource] = useState('level');
    const [stage, setStage] = useState('setup'); // setup | loading | answer | grading | result | revealed | waiting | summary | limit
    const [items, setItems] = useState([]);
    const [index, setIndex] = useState(0);
    const [setId, setSetId] = useState(null);
    const [streaming, setStreaming] = useState(false);
    const [retry, setRetry] = useState('');
    const [error, setError] = useState(null);
    const [allowance, setAllowance] = useState(null);
    const [activeSet, setActiveSet] = useState(null);
    const [history, setHistory] = useState([]);
    const prefetchTimer = useRef(null);

    useEffect(() => {
        try {
            const l = localStorage.getItem('composeLevel');
            const s = localStorage.getItem('composeSource');
            if (l) setLevel(l);
            if (s) setSource(s);
        } catch { /* private mode */ }
    }, []);

    const load = useCallback(() => {
        getJson(`/api/compose?language=${encodeURIComponent(lang)}`).then((d) => { setData(d); setAllowance(d.allowance || null); });
        if (!isAuthenticated) return;
        getJson(`/api/compose/active?language=${encodeURIComponent(lang)}`).then((d) => setActiveSet(d.set || null));
        getJson(`/api/compose/sets?language=${encodeURIComponent(lang)}`).then((d) => setHistory(d.sets || []));
    }, [lang, isAuthenticated]);
    useEffect(() => { load(); }, [load]);

    // Write the next set while they look at the setup screen, so Start is instant.
    useEffect(() => {
        if (!isAuthenticated || stage !== 'setup' || source === 'mine') return undefined;
        clearTimeout(prefetchTimer.current);
        prefetchTimer.current = setTimeout(() => {
            post('/api/compose/prefetch', { language: lang, nativeLanguage: native, level, source }).catch(() => {});
        }, 700);
        return () => clearTimeout(prefetchTimer.current);
    }, [isAuthenticated, stage, lang, native, level, source]);

    const item = items[index];
    const current = item?.attempts[item.attempts.length - 1];

    // A sentence they were waiting on arrived.
    useEffect(() => {
        if (stage === 'waiting' && index < items.length) setStage('answer');
        if (stage === 'waiting' && !streaming && index >= items.length) {
            if (setId) post(`/api/compose/sets/${setId}/finish`, {}).catch(() => {});
            setIndex(Math.max(0, items.length - 1));
            setStage('summary');
        }
    }, [stage, index, items.length, streaming, setId]);

    const start = async () => {
        setError(null);
        setStage('loading');
        setItems([]);
        setIndex(0);
        setRetry('');
        setActiveSet(null);
        setStreaming(true);
        let got = 0;
        let failed = null;
        await readSetStream({ language: lang, nativeLanguage: native, level, source }, (ev) => {
            if (ev.type === 'start') {
                if (ev.setId) setSetId(ev.setId);
                if (ev.allowance) setAllowance(ev.allowance);
            } else if (ev.type === 'prompt') {
                got += 1;
                setItems((list) => [...list, { prompt: ev.prompt, attempts: [], revealed: null }]);
                if (got === 1) setStage((s) => (s === 'loading' ? 'answer' : s));
            } else if (ev.type === 'done') {
                if (ev.setId) setSetId(ev.setId);
            } else if (ev.type === 'error') {
                failed = ev.error;
            }
        });
        setStreaming(false);
        if (!got) {
            setError(failed || 'Could not start. Please try again.');
            setStage('setup');
        }
    };

    const resume = () => {
        if (!activeSet) return;
        const list = activeSet.items.map((it) => ({ prompt: it.prompt, attempts: it.attempts, revealed: it.revealed }));
        const at = list.findIndex((it) => !it.attempts.length && !it.revealed);
        setItems(list);
        setSetId(activeSet.setId);
        setIndex(at < 0 ? list.length - 1 : at);
        setRetry('');
        setError(null);
        setStage(at < 0 ? 'summary' : 'answer');
    };

    const finishSet = (id) => { if (id) post(`/api/compose/sets/${id}/finish`, {}).catch(() => {}); };

    const dropActive = () => {
        if (!activeSet) return;
        finishSet(activeSet.setId);
        window.location.href = `/compose/set/${activeSet.setId}`;
    };

    const submit = async (answer, input) => {
        setError(null);
        setStage('grading');
        const d = await post('/api/compose/grade', { promptId: item.prompt.promptId, answer, input });
        if (d.limit) { setAllowance(d.allowance); setStage('limit'); return; }
        if (!d.success) { setError(d.error || 'Grading failed. Please try again.'); setRetry(answer); setStage('answer'); return; }
        setAllowance(d.allowance);
        setItems((list) => list.map((it, i) => (i === index ? { ...it, attempts: [...it.attempts, { attemptId: d.attemptId, answer, input, result: d.result, references: d.references }] } : it)));
        setStage('result');
    };

    const reveal = async () => {
        const d = await post('/api/compose/reveal', { promptId: item.prompt.promptId });
        setItems((list) => list.map((it, i) => (i === index ? { ...it, revealed: d.references || [] } : it)));
        setStage('revealed');
    };

    const next = () => {
        setRetry('');
        setError(null);
        if (index + 1 < items.length) { setIndex(index + 1); setStage('answer'); return; }
        if (streaming) { setIndex(index + 1); setStage('waiting'); return; }
        finishSet(setId);
        setStage('summary');
        load();
    };

    const close = () => { setStage('setup'); load(); };
    const tryAgain = () => { setRetry(current?.answer || ''); setStage('answer'); };
    const pickLevel = (l) => { setLevel(l); store('composeLevel', l); };
    const pickSource = (s) => { setSource(s); store('composeSource', s); };

    const inSet = ['answer', 'grading', 'result', 'revealed', 'waiting'].includes(stage) && (item || stage === 'waiting');
    const total = Math.max(items.length, streaming ? (source === 'grammar' ? items.length + 1 : 8) : items.length);

    return (
        <Dashboard>
            <div className={styles.page}>
                {stage === 'setup' || stage === 'loading' ? (
                    <>
                        <Hero lang={lang} langName={langName} nativeName={languageName(native)} />

                        {error && <p className={styles.error} role="alert">{error}</p>}

                        {isAuthenticated && activeSet && <ResumeCard set={activeSet} onResume={resume} onDrop={dropActive} />}

                        {!isAuthenticated ? (
                            <section className={styles.signup}>
                                <div>
                                    <strong>Free to try</strong>
                                    <p>Make a free account and get {data?.plans?.[0]?.checks || 5} graded answers every week. Plus is practically unlimited.</p>
                                </div>
                                <Link className={styles.checkBtn} href="/login?next=/compose">Sign up free</Link>
                            </section>
                        ) : (
                            <>
                                <Allowance allowance={allowance} />
                                {data?.week?.answered > 0 && (
                                    <p className={styles.weekLine}>
                                        This week: <b>{data.week.answered}</b> answered · average <b>{data.week.avgScore}</b>
                                        {data.weak?.length > 0 && <> · working on {data.weak.slice(0, 2).map((w) => (TYPE_LABELS[w.type] || w.type).toLowerCase()).join(' and ')}</>}
                                    </p>
                                )}
                            </>
                        )}

                        <div className={styles.setting}>
                            <span className={styles.settingLabel} id="compose-source">What to practice</span>
                            <div className={styles.sourceGrid} role="radiogroup" aria-labelledby="compose-source">
                                {SOURCES.map((s) => {
                                    const locked = isAuthenticated && s.needs && data?.has && !data.has[s.needs];
                                    return (
                                        <button key={s.id} type="button" role="radio" aria-checked={source === s.id}
                                            className={styles.sourceCard} data-on={source === s.id ? 'y' : 'n'} data-locked={locked ? 'y' : 'n'}
                                            onClick={() => pickSource(s.id)}>
                                            <span className={styles.sourceIcon} aria-hidden="true">{s.icon}</span>
                                            <b>{s.title}</b>
                                            <span>{locked ? (s.needs === 'grammar' ? 'Save grammar from a breakdown to unlock this.' : 'Break down a few sentences to unlock this.') : s.body}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {source !== 'mine' && (
                            <div className={styles.setting}>
                                <span className={styles.settingLabel} id="compose-level">Your level</span>
                                <div className={styles.levelRow} role="radiogroup" aria-labelledby="compose-level">
                                    {LEVELS.map((l) => (
                                        <button key={l.id} type="button" role="radio" aria-checked={level === l.id}
                                            className={styles.levelBtn} data-on={level === l.id ? 'y' : 'n'} onClick={() => pickLevel(l.id)}>
                                            {l.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {isAuthenticated && (
                            <button type="button" className={`${styles.checkBtn} ${styles.startBtn}`} onClick={start} disabled={stage === 'loading'}>
                                {stage === 'loading' ? <><span className={styles.spinner} aria-hidden="true" /> Writing your first sentence…</> : activeSet ? 'Start a new set' : 'Start 8 sentences'}
                            </button>
                        )}

                        {isAuthenticated && <SetHistory sets={history} onResume={resume} />}
                    </>
                ) : null}

                {inSet && (
                    <div className={styles.flow}>
                        <div className={styles.progressRow}>
                            <button type="button" className={styles.closeBtn} onClick={close} aria-label="Close. You can resume this set later.">×</button>
                            <div className={styles.bar}><i style={{ width: `${((index + (['answer', 'grading', 'waiting'].includes(stage) ? 0 : 1)) / Math.max(1, total)) * 100}%` }} /></div>
                            <span className={styles.progressNum}>{Math.min(index + 1, total)} / {total}</span>
                        </div>

                        {error && <p className={styles.error} role="alert">{error}</p>}

                        {stage === 'waiting' && (
                            <div className={styles.grading} role="status">
                                <img src="/images/mascot/magpie-think.webp" alt="" className={styles.gradingBird} />
                                <p className={styles.gradingStep}>Writing your next sentence…</p>
                            </div>
                        )}

                        {(stage === 'answer' || stage === 'grading') && item && (
                            <ComposeAnswer
                                prompt={item.prompt}
                                language={lang}
                                languageName={langName}
                                initial={retry}
                                busy={stage === 'grading'}
                                onSubmit={submit}
                                onReveal={reveal}
                            />
                        )}
                        {stage === 'grading' && <GradingCard />}

                        {stage === 'result' && current && (
                            <>
                                <section className={styles.promptMini}>
                                    <span className={styles.label}>You were asked to say</span>
                                    <p>{item.prompt.native}</p>
                                </section>
                                <ComposeResult attempt={current} language={lang} prompt={item.prompt} />
                                <div className={styles.footer}>
                                    <button type="button" className={styles.ghostBtn} onClick={tryAgain}>Try again</button>
                                    <span className={styles.footerNote}>{allowance ? `${allowance.left} graded answers left` : ''}</span>
                                    <button type="button" className={styles.checkBtn} data-tone="und" onClick={next} autoFocus>
                                        {index + 1 >= items.length && !streaming ? 'See results' : 'Continue'}
                                    </button>
                                </div>
                            </>
                        )}

                        {stage === 'revealed' && item && (
                            <>
                                <section className={styles.promptMini}>
                                    <span className={styles.label}>You were asked to say</span>
                                    <p>{item.prompt.native}</p>
                                </section>
                                <section className={styles.revealCard}>
                                    <span className={styles.label}>Here&apos;s how to say it</span>
                                    {(item.revealed || []).map((r, i) => <p key={r} className={`${styles.tl} ${i === 0 ? styles.revealMain : styles.revealAlt}`}>{r}</p>)}
                                    <small>No grade used. It will come back in a later set.</small>
                                </section>
                                <div className={styles.footer}>
                                    <button type="button" className={styles.ghostBtn} onClick={() => setStage('answer')}>Try it now</button>
                                    <span />
                                    <button type="button" className={styles.checkBtn} data-tone="und" onClick={next}>
                                        {index + 1 >= items.length && !streaming ? 'See results' : 'Continue'}
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                )}

                {stage === 'summary' && (
                    <ComposeSummary items={items} language={lang} onAgain={start} onSetup={close} />
                )}
                {stage === 'limit' && <LimitCard allowance={allowance} onBack={() => { setStage(items.some((it) => it.attempts.length) ? 'summary' : 'setup'); }} />}
            </div>
        </Dashboard>
    );
}
