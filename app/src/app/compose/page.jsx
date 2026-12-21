'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Dashboard from '@/components/Dashboard';
import ComposeAnswer, { GradingCard } from '@/components/compose/ComposeAnswer';
import ComposeResult, { TYPE_LABELS } from '@/components/compose/ComposeResult';
import ComposeSummary, { SetHistory } from '@/components/compose/ComposeSummary';
import ComposeWhy, { WhyBar } from '@/components/compose/ComposeWhy';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { readSetStream } from '@/lib/composeStream';
import { composeEvent } from '@/lib/composeEvents';
import { loginHref, rememberNext } from '@/lib/anonSentences';
import styles from '@/styles/pages/compose.module.scss';

const LEVELS = [
    { id: 'beginner', label: 'Beginner' },
    { id: 'intermediate', label: 'Intermediate' },
    { id: 'advanced', label: 'Advanced' },
];
const SOURCES = [
    { id: 'level', art: 'compose-new', title: 'New sentences', body: 'Written for your level. They use words you saved and the mistakes you made last time.' },
    { id: 'grammar', art: 'mygrammar', title: 'My saved grammar', body: 'One sentence per grammar point you saved, so you have to use it yourself.', needs: 'grammar' },
    { id: 'mine', art: 'library', title: 'My analyzed sentences', body: 'Sentences you broke down before, given back in English. Write the original again.', needs: 'mine' },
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
    const logged = useRef(false);
    useEffect(() => {
        if (logged.current) return;
        logged.current = true;
        composeEvent('limit_view');
    }, []);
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
                {allowance?.tier !== 2 && <Link className={styles.checkBtn} href="/pricing?from=compose" onClick={() => composeEvent('upgrade_click', { where: 'limit' })}>See Plus</Link>}
                <button type="button" className={styles.ghostBtn} onClick={onBack}>Back</button>
            </div>
        </section>
    );
}

function Hero({ lang, langName, nativeName, compact }) {
    const art = ART[lang] || 'ko';
    return (
        <header className={styles.heroArt} data-compact={compact ? 'y' : 'n'}>
            <picture>
                <source media="(max-width: 725px)" srcSet={`/images/compose/${art}-phone.webp`} />
                <img src={`/images/compose/${art}-desk.webp`} alt="" className={styles.heroImg} />
            </picture>
            <div className={styles.heroCopy}>
                <span className={styles.heroKicker}>Compose · composition practice</span>
                <h1 className={styles.heroTitle}>Build your own {langName} sentences</h1>
                <p className={styles.heroDek}>
                    You get a sentence in {nativeName} and write it or say it in {langName}. Every mistake comes back marked and explained,
                    with how a native speaker would say it.
                </p>
            </div>
            {!compact && (
                <ol className={styles.heroSteps}>
                    <li><b>1</b><span>Read it in {nativeName}</span></li>
                    <li><b>2</b><span>Write or say it in {langName}</span></li>
                    <li><b>3</b><span>See every fix</span></li>
                </ol>
            )}
        </header>
    );
}

// The typing drills are Korean-only and desktop-only, so only offer them there.
function TypingTip({ lang }) {
    const [show, setShow] = useState(false);
    useEffect(() => {
        let hidden = false;
        try { hidden = localStorage.getItem('composeTypingTip') === 'hide'; } catch { /* private mode */ }
        const desktop = window.innerWidth > 768 && window.matchMedia('(pointer: fine)').matches;
        setShow(lang === 'ko' && desktop && !hidden);
    }, [lang]);
    if (!show) return null;
    return (
        <p className={styles.typingTip}>
            Slow at typing Hangul? <Link href="/typing" target="_blank" onClick={() => composeEvent('typing_tip_click')}>Practice the keyboard</Link> for a few minutes and these sets go faster.
            <button type="button" onClick={() => { setShow(false); store('composeTypingTip', 'hide'); composeEvent('typing_tip_hide'); }} aria-label="Hide this tip">×</button>
        </p>
    );
}

// The sentence that comes after this one, shown above Continue on a result.
// A real sentence to write pulls people on more than a bare button does.
function NextUp({ prompt, writing }) {
    if (!prompt && !writing) return null;
    return (
        <p className={styles.nextUp}>
            <span className={styles.label}>Next</span>
            {prompt ? <span className={styles.nextUpText}>{prompt.native}</span> : <span className={styles.nextUpWait}>Writing your next sentence…</span>}
        </p>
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
    // The research infographic: open on the first visit, a one-line bar after that.
    const [whyOpen, setWhyOpen] = useState(null);
    useEffect(() => {
        let seen = false;
        try { seen = localStorage.getItem('composeWhySeen') === '1'; } catch { /* private mode */ }
        setWhyOpen(!seen);
        store('composeWhySeen', '1');
        const from = new URLSearchParams(window.location.search).get('from');
        composeEvent('page_view', { first: !seen, ...(from ? { from } : {}) });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const goToStart = () => {
        composeEvent('why_start');
        const el = document.getElementById('compose-start');
        if (!el) return;
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.setAttribute('data-flash', 'y');
        setTimeout(() => el.removeAttribute('data-flash'), 1600);
    };

    useEffect(() => {
        try {
            const l = localStorage.getItem('composeLevel');
            const s = localStorage.getItem('composeSource');
            if (l) setLevel(l);
            if (s) setSource(s);
        } catch { /* private mode */ }
    }, []);

    const starts = useRef(0);
    const load = useCallback(() => {
        getJson(`/api/compose?language=${encodeURIComponent(lang)}`).then((d) => { setData(d); setAllowance(d.allowance || null); });
        if (!isAuthenticated) return;
        // A set that started while this was in flight (an answer brought from Home) replaced whatever was open.
        const before = starts.current;
        getJson(`/api/compose/active?language=${encodeURIComponent(lang)}`).then((d) => { if (starts.current === before) setActiveSet(d.set || null); });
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
            setIndex(Math.max(0, items.length - 1));
            showSummary(setId);
        }
    }, [stage, index, items.length, streaming, setId]);

    // One graded answer, for the sentence at `at`. The page's own Check button
    // and an answer brought over from the Home card both end up here.
    const gradeAt = async (at, promptId, answer, input) => {
        setError(null);
        setStage('grading');
        const d = await post('/api/compose/grade', { promptId, answer, input });
        if (d.limit) { setAllowance(d.allowance); setStage('limit'); return; }
        if (!d.success) { setError(d.error || 'Grading failed. Please try again.'); setRetry(answer); setStage('answer'); return; }
        setAllowance(d.allowance);
        setItems((list) => list.map((it, i) => (i === at ? { ...it, attempts: [...it.attempts, { attemptId: d.attemptId, answer, input, result: d.result, references: d.references }] } : it)));
        setStage('result');
    };

    // `tried` is an answer written on the Home card: { starter, native, answer }.
    // The set then opens with that sentence and goes straight to grading it.
    const start = async (where = 'panel', tried = null) => {
        const setup = tried ? { level: 'beginner', source: 'level' } : { level, source };
        composeEvent(where === 'summary' ? 'again_click' : 'start_click', { ...setup, language: lang, ...(tried ? { where } : {}) });
        const clicked = Date.now();
        let newSetId = null;
        let ready = false;
        setError(null);
        setStage('loading');
        setItems([]);
        setIndex(0);
        setRetry('');
        setActiveSet(null);
        starts.current += 1;
        setStreaming(true);
        let got = 0;
        let failed = null;
        if (tried) setSource('level');
        await readSetStream({ language: lang, nativeLanguage: native, ...setup, ...(tried ? { starter: tried.starter } : {}) }, (ev) => {
            if (ev.type === 'start') {
                newSetId = ev.setId || null;
                ready = !!ev.ready;
                if (ev.setId) setSetId(ev.setId);
                if (ev.allowance) setAllowance(ev.allowance);
            } else if (ev.type === 'prompt') {
                got += 1;
                setItems((list) => [...list, { prompt: ev.prompt, attempts: [], revealed: null }]);
                if (got === 1) {
                    composeEvent('first_sentence', { ms: Date.now() - clicked, ready, ...setup }, newSetId);
                    // Only grade the Home answer against the sentence it was written for.
                    if (tried && ev.prompt.native === tried.native) {
                        setRetry(tried.answer);
                        gradeAt(0, ev.prompt.promptId, tried.answer, 'typed');
                    } else {
                        setStage((s) => (s === 'loading' ? 'answer' : s));
                    }
                }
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
        composeEvent('resume_click', {}, activeSet.setId);
        const list = activeSet.items.map((it) => ({ prompt: it.prompt, attempts: it.attempts, revealed: it.revealed }));
        const at = list.findIndex((it) => !it.attempts.length && !it.revealed);
        setItems(list);
        setSetId(activeSet.setId);
        setIndex(at < 0 ? list.length - 1 : at);
        setRetry('');
        setError(null);
        setStage(at < 0 ? 'summary' : 'answer');
    };

    const finishSet = (id) => (id ? post(`/api/compose/sets/${id}/finish`, {}).catch(() => {}) : Promise.resolve());

    // Finish first, so the review page loads with every answer shown.
    const dropActive = async () => {
        if (!activeSet) return;
        composeEvent('end_early_click', { n: activeSet.done }, activeSet.setId);
        await finishSet(activeSet.setId);
        window.location.href = `/compose/set/${activeSet.setId}`;
    };

    // After a set ends, reload it from the server so skipped sentences come with their answers.
    const showSummary = async (id) => {
        setStage('summary');
        composeEvent('summary_view', { n: items.filter((it) => it.attempts.length).length }, id);
        await finishSet(id);
        const d = await getJson(`/api/compose/sets/${encodeURIComponent(id)}`);
        if (d.success && d.set) setItems(d.set.items);
        load();
    };

    const submit = (answer, input) => gradeAt(index, item.prompt.promptId, answer, input);

    // An answer written on Home for the next sentence of the set left open:
    // open that set at that sentence and grade the answer. If the set has
    // moved on since (closed, or that sentence already answered), the answer
    // is not graded against anything else and the page opens as usual.
    const continueWith = async (tried) => {
        setStage('loading');
        const d = await getJson(`/api/compose/active?language=${encodeURIComponent(lang)}`).catch(() => ({}));
        const set = d.set;
        const list = (set?.items || []).map((it) => ({ prompt: it.prompt, attempts: it.attempts, revealed: it.revealed }));
        const at = set?.setId === tried.setId ? list.findIndex((it) => it.prompt.promptId === tried.promptId) : -1;
        if (at < 0 || list[at].attempts.length || list[at].revealed) { setStage('setup'); return; }
        composeEvent('resume_click', { where: 'home_daily' }, set.setId);
        starts.current += 1;
        setActiveSet(null);
        setItems(list);
        setSetId(set.setId);
        setIndex(at);
        setRetry(tried.answer);
        gradeAt(at, tried.promptId, tried.answer, 'typed');
    };

    // An answer written on the Home card (components/home/HomeView, ComposeTry):
    // open its set and grade it right away. Once per visit, and only while fresh.
    const triedRan = useRef(false);
    useEffect(() => {
        if (!isAuthenticated || triedRan.current) return;
        triedRan.current = true;
        let tried = null;
        try {
            tried = JSON.parse(sessionStorage.getItem('composeTry') || 'null');
            sessionStorage.removeItem('composeTry');
        } catch { /* storage blocked */ }
        if (!tried?.answer || tried.language !== lang || Date.now() - tried.at > 10 * 60 * 1000) return;
        if (tried.promptId) continueWith(tried);
        else if (tried.starter) start('home_try', tried);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isAuthenticated]);

    const reveal = async () => {
        const d = await post('/api/compose/reveal', { promptId: item.prompt.promptId });
        setItems((list) => list.map((it, i) => (i === index ? { ...it, revealed: d.references || [] } : it)));
        setStage('revealed');
    };

    const next = () => {
        composeEvent('next_click', { n: index + 1, where: stage === 'revealed' ? 'revealed' : 'result' }, setId);
        setRetry('');
        setError(null);
        if (index + 1 < items.length) { setIndex(index + 1); setStage('answer'); return; }
        if (streaming) { setIndex(index + 1); setStage('waiting'); return; }
        showSummary(setId);
    };

    const close = () => {
        if (stage !== 'summary') composeEvent('close_set', { n: items.filter((it) => it.attempts.length || it.revealed).length }, setId);
        setStage('setup');
        load();
    };
    const tryAgain = () => { composeEvent('try_again', {}, setId); setRetry(current?.answer || ''); setStage('answer'); };
    const pickLevel = (l) => { if (l !== level) composeEvent('level_pick', { level: l }); setLevel(l); store('composeLevel', l); };
    const pickSource = (s) => { if (s !== source) composeEvent('source_pick', { source: s }); setSource(s); store('composeSource', s); };

    const inSet = ['answer', 'grading', 'result', 'revealed', 'waiting'].includes(stage) && (item || stage === 'waiting');
    const upNext = items[index + 1]?.prompt || null;
    const total = Math.max(items.length, streaming ? (source === 'grammar' ? items.length + 1 : 8) : items.length);

    return (
        <Dashboard>
            <div className={styles.page} data-wide={stage === 'setup' || stage === 'loading' ? 'y' : 'n'}>
                {stage === 'setup' || stage === 'loading' ? (
                    <>
                        {error && <p className={styles.error} role="alert">{error}</p>}

                        {isAuthenticated && activeSet && <ResumeCard set={activeSet} onResume={resume} onDrop={dropActive} />}

                        <div className={styles.top}>
                        <div className={styles.lead}>
                            <Hero lang={lang} langName={langName} nativeName={languageName(native)} compact={!!whyOpen} />
                            {whyOpen === true && <ComposeWhy language={lang} langName={langName} onHide={() => { composeEvent('why_hide'); setWhyOpen(false); }} onStart={goToStart} />}
                            {whyOpen === false && <WhyBar onOpen={() => { composeEvent('why_open'); setWhyOpen(true); }} />}
                        </div>
                        <div className={styles.side}>

                        <section className={styles.panel} id="compose-start">
                            <div className={styles.panelHead}>
                                <h2 className={styles.sectionTitle}>{activeSet ? 'Start a new set' : 'Start a set'}</h2>
                                <span className={styles.panelSub}>8 sentences · about 10 minutes</span>
                            </div>

                            <div className={styles.step}>
                                <span className={styles.stepNum}>1</span>
                                <div className={styles.stepBody}>
                                    <span className={styles.settingLabel} id="compose-source">What to write</span>
                                    <div className={styles.sourceGrid} role="radiogroup" aria-labelledby="compose-source">
                                        {SOURCES.map((s) => {
                                            const locked = isAuthenticated && s.needs && data?.has && !data.has[s.needs];
                                            return (
                                                <button key={s.id} type="button" role="radio" aria-checked={source === s.id}
                                                    className={styles.sourceCard} data-on={source === s.id ? 'y' : 'n'} data-locked={locked ? 'y' : 'n'}
                                                    onClick={() => pickSource(s.id)}>
                                                    <img className={styles.sourceArt} src={`/images/topics/${s.art}.webp`} alt="" width="160" height="125" />
                                                    <span className={styles.radioDot} aria-hidden="true" />
                                                    <b>{s.title}</b>
                                                    <span>{locked ? (s.needs === 'grammar' ? 'Save grammar from a breakdown to use this.' : 'Break down a few sentences to use this.') : s.body}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>

                            {source !== 'mine' && (
                                <div className={styles.step}>
                                    <span className={styles.stepNum}>2</span>
                                    <div className={styles.stepBody}>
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
                                </div>
                            )}

                            <div className={styles.panelFoot}>
                                {isAuthenticated ? (
                                    <>
                                        <button type="button" className={`${styles.checkBtn} ${styles.startBtn}`} onClick={() => start('panel')} disabled={stage === 'loading'}>
                                            {stage === 'loading' ? <><span className={styles.spinner} aria-hidden="true" /> Writing your first sentence…</> : 'Start'}
                                        </button>
                                        <Allowance allowance={allowance} />
                                    </>
                                ) : (
                                    <>
                                        <Link className={`${styles.checkBtn} ${styles.startBtn}`} href={loginHref(true)} onClick={() => { rememberNext('/compose'); composeEvent('signup_click'); }}>Sign up free to start</Link>
                                        <p className={styles.panelNote}>Free accounts get {data?.plans?.[0]?.checks || 5} graded answers a week. Plus is practically unlimited.</p>
                                    </>
                                )}
                            </div>
                        </section>
                        </div>
                        </div>

                        {isAuthenticated && (
                            <SetHistory sets={history} onResume={resume} summary={data?.week?.answered > 0 && (
                                <>This week you answered <b>{data.week.answered}</b> with an average of <b>{data.week.avgScore}</b>
                                {data.weak?.length > 0 && <>. Most of your mistakes were {data.weak.slice(0, 2).map((w) => (TYPE_LABELS[w.type] || w.type).toLowerCase()).join(' and ')}</>}.</>
                            )} />
                        )}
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
                        {stage === 'answer' && <TypingTip lang={lang} />}
                        {stage === 'grading' && <GradingCard />}

                        {stage === 'result' && current && (
                            <>
                                <section className={styles.promptMini}>
                                    <span className={styles.label}>You were asked to say</span>
                                    <p>{item.prompt.native}</p>
                                </section>
                                <ComposeResult attempt={current} language={lang} prompt={item.prompt} />
                                <div className={styles.footer}>
                                    <NextUp prompt={upNext} writing={streaming && !upNext} />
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
                                    <NextUp prompt={upNext} writing={streaming && !upNext} />
                                    <button type="button" className={styles.ghostBtn} onClick={() => { composeEvent('try_after_reveal', {}, setId); setStage('answer'); }}>Try it now</button>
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
                    <ComposeSummary items={items} language={lang} setId={setId} onAgain={() => start('summary')} onSetup={close} />
                )}
                {stage === 'limit' && <LimitCard allowance={allowance} onBack={() => { setStage(items.some((it) => it.attempts.length) ? 'summary' : 'setup'); }} />}
            </div>
        </Dashboard>
    );
}
