'use client';
import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import Dashboard from '@/components/Dashboard';
import SpeakScene from '@/components/speak/SpeakScene';
import SpeakResults from '@/components/speak/SpeakResults';
import { CHARACTERS, ASSISTS, defaultAssist } from '@/components/speak/characters';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { speakEvent } from '@/lib/speakEvents';
import { loginHref, rememberNext } from '@/lib/anonSentences';
import { SPEAK_SCENARIOS } from '@/content/speakScenarios';
import styles from '@/styles/pages/speak.module.scss';

const LEVELS = [
    { id: 'beginner', label: 'Beginner' },
    { id: 'intermediate', label: 'Intermediate' },
    { id: 'advanced', label: 'Advanced' },
];
const PLAN_NAMES = ['Free', 'Basic', 'Plus'];

const languageName = (code) => {
    try { return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) || code; } catch { return code; }
};
const per = (p) => (p.windowDays === 7 ? 'week' : 'month');
const shortDate = (d) => new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const store = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

export default function SpeakPage() {
    const { isAuthenticated } = useAuth();
    const { language, nativeLanguage } = useLanguage();
    const [data, setData] = useState(null);
    const [level, setLevel] = useState('beginner');
    const [assist, setAssist] = useState('guided');
    const [active, setActive] = useState(null);
    const [result, setResult] = useState(null);
    const [limit, setLimit] = useState(null);
    const [past, setPast] = useState(null);

    const load = useCallback(() => {
        fetch(`/api/speak?language=${encodeURIComponent(language || 'ko')}`, { credentials: 'include' })
            .then((r) => r.json()).then(setData).catch(() => setData({ scenarios: [], plans: [] }));
    }, [language]);
    useEffect(() => { load(); }, [load, isAuthenticated]);
    useEffect(() => {
        const from = new URLSearchParams(window.location.search).get('from');
        speakEvent('picker_view', from ? { from } : {});
    }, []);
    useEffect(() => {
        if (!isAuthenticated || active || result) return;
        fetch('/api/speak/stats', { credentials: 'include' })
            .then((r) => r.json()).then((d) => d.success && setPast(d)).catch(() => {});
    }, [isAuthenticated, active, result]);

    useEffect(() => {
        try {
            const l = localStorage.getItem('speakLevel');
            const a = localStorage.getItem('speakAssist');
            if (l) setLevel(l);
            setAssist(a || defaultAssist(l || 'beginner'));
        } catch { /* private mode */ }
    }, []);
    const pickLevel = (l) => {
        setLevel(l);
        store('speakLevel', l);
        // A new level resets help to that level's default unless they chose one.
        let chosen = null;
        try { chosen = localStorage.getItem('speakAssist'); } catch { /* private mode */ }
        if (!chosen) setAssist(defaultAssist(l));
    };
    const pickAssist = (a) => { setAssist(a); store('speakAssist', a); };

    const allowance = data?.allowance;
    const tier = allowance?.tier || 0;
    const plans = data?.plans || [];

    const start = (s) => {
        if (allowance && allowance.leftSeconds < 30) { setLimit(allowance); speakEvent('limit_hit', { where: 'picker', scene: s.id }); return; }
        speakEvent('scene_click', { scene: s.id, assist });
        setResult(null);
        setLimit(null);
        setActive(s);
    };

    const onDone = useCallback((r) => {
        setActive(null);
        if (r) {
            setResult(r);
            if (r.allowance) setData((d) => ({ ...d, allowance: r.allowance }));
            window.scrollTo?.(0, 0);
        }
        load();
    }, [load]);

    const onLimit = useCallback((a) => {
        setActive(null);
        setLimit(a || allowance || {});
        speakEvent('limit_hit', { where: 'start' });
    }, [allowance]);


    const nativeName = languageName(nativeLanguage || 'en');
    // The static list is the first HTML. A live response replaces it once it arrives.
    const scenarios = data?.scenarios?.length ? data.scenarios : SPEAK_SCENARIOS;

    if (active) {
        return (
            <div className={styles.callShell}>
                <SpeakScene
                    scenario={active}
                    level={level}
                    assist={assist}
                    tier={tier}
                    language={language}
                    nativeLanguage={nativeLanguage}
                    nativeName={nativeName}
                    beta={data?.beta !== false}
                    onDone={onDone}
                    onLimit={onLimit}
                />
            </div>
        );
    }

    if (result) {
        return (
            <Dashboard>
                <SpeakResults
                    result={result}
                    language={language}
                    nativeLanguage={nativeLanguage}
                    tier={tier}
                    allowance={allowance}
                    onAllowance={(a) => setData((d) => ({ ...d, allowance: a }))}
                    onAgain={() => { speakEvent('play_again', { scene: result.scenario.id }, result.sessionId); start(result.scenario); }}
                    onBack={() => { speakEvent('more_scenes', {}, result.sessionId); setResult(null); window.scrollTo?.(0, 0); }}
                />
            </Dashboard>
        );
    }

    const minutesLeft = allowance ? Math.floor(allowance.leftSeconds / 60) : 0;

    return (
        <Dashboard>
            <div className={styles.page}>
                <header className={styles.hero}>
                    <div className={styles.heroCast} aria-hidden="true">
                        <img className={styles.heroSora} src="/images/speak/sora/happy.webp" alt="" width={705} height={940} />
                        <img className={styles.heroHorang} src="/images/speak/horang/happy.webp" alt="" width={705} height={940} />
                    </div>
                    <div className={styles.heroText}>
                        <p className={styles.label}>Speak {data?.beta !== false && <span className={styles.betaPill}>Beta</span>}</p>
                        <h1 className={styles.title}>Talk it out with Horang and Sora</h1>
                        <p className={styles.dek}>
                            Pick a scene and just talk out loud. They play the barista, the taxi driver or your new friend in Seoul,
                            help in {nativeName} when you get stuck, and work in the words you&apos;ve saved.
                        </p>
                        {data?.beta !== false && (
                            <p className={styles.betaNote}>
                                Speak is brand new and still in beta. If a call goes wrong, tell us right after it and we&apos;ll give you those minutes back.
                            </p>
                        )}
                        {isAuthenticated && past?.calls > 0 && (
                            <Link className={styles.historyLink} href="/speak/history?from=hero">
                                📜 Your past conversations ({past.calls})
                            </Link>
                        )}
                    </div>
                </header>

                {limit && (
                    <section className={styles.limit}>
                        <h2>You&apos;ve used your speaking minutes</h2>
                        <p>
                            {limit.tier === 2
                                ? `Your minutes come back as older calls roll off${limit.resetsAt ? `, starting ${shortDate(limit.resetsAt)}` : ''}. Thanks for talking so much!`
                                : `More come back${limit.resetsAt ? ` on ${shortDate(limit.resetsAt)}` : ' soon'}. Or upgrade and keep talking today.`}
                        </p>
                        {limit.tier !== 2 && <Link className={styles.primaryBtn} href="/pricing" onClick={() => speakEvent('upsell_click', { where: 'limit' })}>See plans</Link>}
                    </section>
                )}

                <section className={styles.planCard} aria-label="Your speaking minutes">
                    {isAuthenticated && allowance ? (
                        <div className={styles.meterBlock}>
                            <div className={styles.meterHead}>
                                <strong>{minutesLeft} of {allowance.minutes} minutes left</strong>
                                <span>{PLAN_NAMES[tier]} plan · per {per(allowance)}</span>
                            </div>
                            <div className={styles.meter}><div style={{ width: `${Math.min(100, (allowance.leftSeconds / (allowance.minutes * 60)) * 100)}%` }} /></div>
                            <p className={styles.meterNote}>
                                {allowance.usedSeconds > 0 && allowance.resetsAt
                                    ? `Minutes come back as calls roll off, starting ${shortDate(allowance.resetsAt)}.`
                                    : `Only time on a call counts, and a call is at most 10 minutes.`}
                            </p>
                        </div>
                    ) : (
                        <div className={styles.meterBlock}>
                            <div className={styles.meterHead}><strong>Try it free</strong><span>No card needed</span></div>
                            <p className={styles.meterNote}>Make a free account and get {plans[0]?.minutes || 5} speaking minutes every week.</p>
                            <Link className={styles.primaryBtn} href={loginHref(true)} onClick={() => { rememberNext('/speak'); speakEvent('signup_click', { where: 'plan_card' }); }}>Sign up free to talk</Link>
                        </div>
                    )}
                    {plans.length > 0 && tier < 2 && (
                        <ul className={styles.planList}>
                            {plans.map((p) => (
                                <li key={p.tier} className={isAuthenticated && p.tier === tier ? styles.planOn : ''}>
                                    <span className={styles.planName}>{PLAN_NAMES[p.tier]}</span>
                                    <span className={styles.planMinutes}>{p.minutes} min</span>
                                    <span className={styles.planPer}>per {per(p)}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                    {isAuthenticated && tier < 2 && (
                        <Link className={styles.upgradeLink} href="/pricing" onClick={() => speakEvent('upsell_click', { where: 'plan_card' })}>
                            {tier === 0 ? 'Get more minutes' : 'Double it with Plus'}
                        </Link>
                    )}
                </section>

                {isAuthenticated && past?.calls > 0 && (
                    <section className={styles.pastCard} aria-label="Your past conversations">
                        <span className={styles.pastFaces} aria-hidden="true">
                            {Object.values(CHARACTERS).map((ch) => (
                                <span key={ch.id} className={styles.castFace} style={{ '--face': ch.face, '--accent': ch.color, '--accent-soft': ch.soft, '--size': '52px' }}>
                                    <img src={`/images/speak/${ch.id}/happy.webp`} alt="" width={705} height={940} />
                                </span>
                            ))}
                        </span>
                        <span className={styles.pastText}>
                            <b>Pick up where you left off</b>
                            <span>
                                {past.last?.title ? `Your last call: ${past.last.title}. ` : ''}
                                Read the transcript with translations, save the grammar and break down any line you said.
                            </span>
                        </span>
                        <span className={styles.pastActions}>
                            {past.last && (
                                <Link className={styles.pastBtn} href={`/speak/history/${past.last.sessionId}?from=picker`}>Open last call</Link>
                            )}
                            <Link className={styles.pastAll} href="/speak/history?from=picker">
                                All {past.calls} {past.calls === 1 ? 'conversation' : 'conversations'}
                            </Link>
                        </span>
                    </section>
                )}

                <div className={styles.settings}>
                    <div className={styles.setting}>
                        <span className={styles.settingLabel} id="speak-level">Your level</span>
                        <div className={styles.levelRow} role="radiogroup" aria-labelledby="speak-level">
                            {LEVELS.map((l) => (
                                <button key={l.id} type="button" role="radio" aria-checked={level === l.id}
                                    className={`${styles.levelBtn} ${level === l.id ? styles.levelOn : ''}`} onClick={() => pickLevel(l.id)}>
                                    {l.label}
                                </button>
                            ))}
                        </div>
                    </div>
                    <div className={styles.setting}>
                        <span className={styles.settingLabel} id="speak-assist">How much help</span>
                        <div className={styles.levelRow} role="radiogroup" aria-labelledby="speak-assist">
                            {ASSISTS.map((a) => (
                                <button key={a.id} type="button" role="radio" aria-checked={assist === a.id}
                                    className={`${styles.levelBtn} ${assist === a.id ? styles.levelOn : ''}`} onClick={() => pickAssist(a.id)}>
                                    {a.label}
                                </button>
                            ))}
                        </div>
                        <span className={styles.settingHint}>{ASSISTS.find((a) => a.id === assist)?.blurb}</span>
                    </div>
                </div>

                {Object.values(CHARACTERS).map((ch) => {
                    const list = scenarios.filter((s) => (s.character || 'horang') === ch.id);
                    if (!list.length) return null;
                    return (
                        <section key={ch.id} className={styles.castGroup} style={{ '--accent': ch.color, '--accent-soft': ch.soft }}>
                            <div className={styles.castHead}>
                                <span className={styles.castFace} style={{ '--face': ch.face }}><img src={`/images/speak/${ch.id}/happy.webp`} alt="" width={705} height={940} /></span>
                                <div>
                                    <h2 className={styles.castName}>With {ch.name}</h2>
                                    <p className={styles.castTag}>{ch.tagline}</p>
                                </div>
                            </div>
                            <ul className={styles.sceneGrid}>
                                {list.map((s) => (
                                    <li key={s.id}>
                                        {isAuthenticated ? (
                                            <button type="button" className={styles.sceneCard} onClick={() => start(s)}>
                                                <SceneCardBody s={s} />
                                            </button>
                                        ) : (
                                            <Link className={styles.sceneCard} href={loginHref(true)} onClick={() => { rememberNext('/speak'); speakEvent('signup_click', { where: 'scene', scene: s.id }); }}>
                                                <SceneCardBody s={s} />
                                            </Link>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        </section>
                    );
                })}

                <p className={styles.footNote}>
                    Headphones help them hear you clearly. Your microphone is only on during a call, and conversations are saved to your account.
                </p>
            </div>
        </Dashboard>
    );
}

function SceneCardBody({ s }) {
    return (
        <>
            <span className={styles.sceneThumb} style={{ backgroundImage: `url(/images/speak/bg/${s.background}.webp)` }} />
            <span className={styles.sceneInfo}>
                <span className={styles.sceneLevel}>{s.level === 'any' ? 'Any level' : s.level}</span>
                <span className={styles.sceneName}>{s.title}</span>
                <span className={styles.sceneBlurb}>{s.blurb}</span>
                {s.goals?.length > 0 && (
                    <span className={styles.sceneGoals}>{s.goals.join(' · ')}</span>
                )}
            </span>
        </>
    );
}
