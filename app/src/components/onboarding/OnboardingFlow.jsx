'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { WELCOME_KEY } from '@/components/CardTrialOffer';
import Mascot from '@/components/Mascot';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { track } from '@/lib/analytics';
import {
    FIRST_LINE_KEY, GOALS, LEVEL_HINT, langName, levelPhrase, levelsFor, OWN_LINE_MAX, ownLineIdeas,
    queueBreakdown, reasonsFor, reasonsPhrase, saveOnboarding, showOwnLine, skipOnboarding,
} from '@/lib/onboarding';
import { inputScript } from '@/lib/inputScript';
import styles from '@/styles/components/onboarding.module.scss';

// Three questions after sign-up, then a plan and the first line, picked from
// the answers. Full screen on phones, a big card on desktop. Lines from the
// plan are free to break down (server: utils/onboarding).
const STEPS = ['welcome', 'reasons', 'level', 'goal', 'plan'];

const Check = () => (
    <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
        <path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

export default function OnboardingFlow({ source = 'home', onClose }) {
    const { user, updateOnboarding } = useAuth();
    const { language, setLanguage } = useLanguage();
    const router = useRouter();
    const lang = language || 'ko';
    const [step, setStep] = useState('welcome');
    const [reasons, setReasons] = useState([]);
    const [level, setLevel] = useState(null);
    const [goal, setGoal] = useState(3);
    const emailOffer = !!user?.onboarding?.emailOffer;
    const [morningEmail, setMorningEmail] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [today, setToday] = useState(null);
    const [ownText, setOwnText] = useState('');
    const ownRef = useRef(null);
    const cardRef = useRef(null);
    // Half of new plans end by asking for a line of their own (server: ownLineFields)
    const askOwn = showOwnLine(user);
    const firstName = user?.name ? user.name.split(' ')[0] : '';
    // Signed up from a breakdown and just read it (OnboardingHost)
    const afterBreakdown = source === 'after_signup';

    useEffect(() => {
        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        track('onboarding_view', { source, lang });
        return () => { document.body.style.overflow = overflow; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        cardRef.current?.scrollTo?.(0, 0);
        cardRef.current?.focus();
        if (step !== 'welcome') track('onboarding_step', { step, source, ...(step === 'plan' && { ownLine: askOwn ? 1 : 0 }) });
        // Ready to type on a computer; on a phone the keyboard would cover the page
        if (step === 'plan' && askOwn && window.matchMedia('(pointer: fine)').matches) ownRef.current?.focus();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [step, source]);

    const index = STEPS.indexOf(step);
    const questionNumber = index >= 1 && index <= 3 ? index : null;
    const back = () => setStep(STEPS[Math.max(0, index - 1)]);

    const skip = () => {
        track('onboarding_skip', { step, source });
        skipOnboarding(source).catch(() => {});
        updateOnboarding({ ...(user?.onboarding || {}), ask: false, state: 'skipped' });
        onClose();
    };

    const toggleReason = (key) => {
        setReasons((list) => (list.includes(key) ? list.filter((r) => r !== key) : [...list, key]));
    };

    const build = async () => {
        setSaving(true);
        setError('');
        const answers = { lang, reasons, level, goal, morningEmail: emailOffer && morningEmail };
        try {
            const data = await saveOnboarding(answers, source);
            if (!data?.success || !data.today) throw new Error(data?.error || 'not saved');
            setToday(data.today);
            updateOnboarding(data.onboarding);
            track('onboarding_done', {
                source, lang, reasons: reasons.join(','), level, goal, email: answers.morningEmail ? 'on' : (emailOffer ? 'off' : 'none'),
            });
            setStep('plan');
        } catch {
            setError("That didn't save. Check your connection and try again.");
        } finally {
            setSaving(false);
        }
    };

    const first = today?.lines?.[0];
    // line: 'ours' (the plan's first line) or 'own' (typed on the last step)
    const run = (line = 'ours') => {
        const text = line === 'own' ? ownText.trim() : first?.text;
        if (!text) return;
        track('onboarding_run', { source, lang, line, ownLine: askOwn ? 1 : 0, ...(line === 'own' && { script: inputScript(text) }) });
        if (first?.lang && first.lang !== language) setLanguage(first.lang);
        queueBreakdown(text);
        try {
            sessionStorage.setItem(FIRST_LINE_KEY, '1');
            // Right after sign-up the trial offer follows this breakdown, as it
            // did after the old welcome sheet (CardTrialOffer, trigger 'welcome').
            if (source === 'signup') sessionStorage.setItem(WELCOME_KEY, '1');
        } catch {}
        onClose();
        router.push('/analyze');
    };
    const later = () => {
        track('onboarding_later', { source });
        onClose();
    };

    const reasonList = reasonsFor(lang);
    const levels = levelsFor(lang);
    const from = first ? reasonsPhrase(lang, [first.reason]) : '';
    const lines = today?.lines?.length || goal;

    return (
        <div className={styles.overlay} role="presentation">
            <div
                ref={cardRef}
                className={styles.card}
                role="dialog"
                aria-modal="true"
                aria-labelledby="onboarding-title"
                tabIndex={-1}
                data-step={step}
            >
                {questionNumber && (
                    <div className={styles.bar}>
                        <button type="button" className={styles.back} onClick={back} aria-label="Back">
                            <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M12.5 4l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                        </button>
                        <div className={styles.progress} role="progressbar" aria-valuemin={0} aria-valuemax={3} aria-valuenow={questionNumber} aria-label={`Question ${questionNumber} of 3`}>
                            <i style={{ width: `${(questionNumber / 3) * 100}%` }} />
                        </div>
                        <button type="button" className={styles.skip} onClick={skip}>Skip</button>
                    </div>
                )}

                {step === 'welcome' && (
                    <>
                        <div className={`${styles.body} ${styles.center}`}>
                            <div className={styles.hello}>
                                <Mascot pose="wave" size={132} motion="bob" />
                                <p className={styles.bubble}>Hi{firstName ? ` ${firstName}` : ''}! I&apos;m Kkachi.</p>
                            </div>
                            <h2 id="onboarding-title" className={`${styles.title} ${styles.big}`}>
                                {afterBreakdown ? 'Want lines like this every day?' : <>Let&apos;s set Hanbok up for you</>}
                            </h2>
                            <p className={styles.sub}>
                                {afterBreakdown
                                    ? `Three quick questions. Then a few ${langName(lang)} lines a day, picked for you.`
                                    : `Three quick questions. Then your first ${langName(lang)} line, picked for you.`}
                            </p>
                            <span className={styles.time}>About 30 seconds</span>
                        </div>
                        <div className={styles.foot}>
                            <button type="button" className={styles.primary} onClick={() => setStep('reasons')} autoFocus>Let&apos;s go</button>
                            <button type="button" className={styles.textButton} onClick={skip}>{afterBreakdown ? 'Not now' : 'Skip for now'}</button>
                        </div>
                    </>
                )}

                {step === 'reasons' && (
                    <>
                        <div className={styles.body}>
                            <p className={styles.label}>1 of 3</p>
                            <h2 id="onboarding-title" className={styles.title}>What do you want to understand?</h2>
                            <p className={styles.sub}>Pick as many as you like. Your lines come from these.</p>
                            <div className={styles.tiles}>
                                {reasonList.map((r) => {
                                    const on = reasons.includes(r.key);
                                    return (
                                        <button
                                            key={r.key}
                                            type="button"
                                            className={`${styles.tile} ${on ? styles.on : ''}`}
                                            aria-pressed={on}
                                            onClick={() => toggleReason(r.key)}
                                        >
                                            <img src={r.art} alt="" width="72" height="72" />
                                            <span>{r.label}</span>
                                            <i className={styles.tick}>{on && <Check />}</i>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                        <div className={styles.foot}>
                            <button type="button" className={styles.primary} disabled={reasons.length === 0} onClick={() => setStep('level')}>Continue</button>
                        </div>
                    </>
                )}

                {step === 'level' && (
                    <>
                        <div className={styles.body}>
                            <p className={styles.label}>2 of 3</p>
                            <h2 id="onboarding-title" className={styles.title}>How much {langName(lang)} do you know?</h2>
                            <p className={styles.sub}>So your first lines aren&apos;t too easy or too hard.</p>
                            <div className={styles.rows} role="radiogroup" aria-label="Your level">
                                {levels.map((l) => (
                                    <button
                                        key={l.key}
                                        type="button"
                                        role="radio"
                                        aria-checked={level === l.key}
                                        className={`${styles.row} ${level === l.key ? styles.on : ''}`}
                                        onClick={() => setLevel(l.key)}
                                    >
                                        <img src={l.art} alt="" width="52" height="52" />
                                        <span className={styles.rowText}>
                                            <strong>{l.label}</strong>
                                            <small>{l.detail}</small>
                                        </span>
                                        <i className={styles.radio} />
                                    </button>
                                ))}
                            </div>
                            {level && <p className={styles.hint}>{LEVEL_HINT[level]}</p>}
                        </div>
                        <div className={styles.foot}>
                            <button type="button" className={styles.primary} disabled={!level} onClick={() => setStep('goal')}>Continue</button>
                        </div>
                    </>
                )}

                {step === 'goal' && (
                    <>
                        <div className={styles.body}>
                            <p className={styles.label}>3 of 3</p>
                            <h2 id="onboarding-title" className={styles.title}>How many lines a day?</h2>
                            <p className={styles.sub}>Lines from your plan are free to break down. You can change this any time.</p>
                            <div className={styles.rows} role="radiogroup" aria-label="Lines a day">
                                {GOALS.map((g) => (
                                    <button
                                        key={g.value}
                                        type="button"
                                        role="radio"
                                        aria-checked={goal === g.value}
                                        className={`${styles.row} ${goal === g.value ? styles.on : ''}`}
                                        onClick={() => setGoal(g.value)}
                                    >
                                        <span className={styles.count}>{g.value}</span>
                                        <span className={styles.rowText}>
                                            <strong>{g.name}</strong>
                                            <small>{g.detail}</small>
                                        </span>
                                        <i className={styles.radio} />
                                    </button>
                                ))}
                            </div>
                            {emailOffer && (
                                <label className={styles.switchRow}>
                                    <span className={styles.rowText}>
                                        <strong>Email me my lines each morning</strong>
                                        <small>At 8 AM, ready to break down. Stop any time.</small>
                                    </span>
                                    <input type="checkbox" checked={morningEmail} onChange={(e) => setMorningEmail(e.target.checked)} />
                                    <i className={styles.switch} aria-hidden="true" />
                                </label>
                            )}
                            <p className={styles.hint}>Save a word today and I&apos;ll bring it back tomorrow.</p>
                            {error && <p className={styles.error} role="alert">{error}</p>}
                        </div>
                        <div className={styles.foot}>
                            <button type="button" className={styles.primary} disabled={saving} onClick={build}>
                                {saving ? 'Building your plan…' : 'Build my plan'}
                            </button>
                        </div>
                    </>
                )}

                {step === 'plan' && first && askOwn && (
                    <>
                        <div className={styles.body}>
                            <div className={`${styles.planHead} ${styles.ownHead}`}>
                                <Mascot pose="celebrate" size={84} />
                                <div>
                                    <span className={styles.ready}>Plan ready: {lines === 1 ? '1 line a day' : `${lines} lines a day`}</span>
                                    <h2 id="onboarding-title" className={styles.title}>Got a line you want to understand?</h2>
                                </div>
                            </div>
                            <form
                                className={styles.own}
                                onSubmit={(e) => { e.preventDefault(); run('own'); }}
                            >
                                <label htmlFor="onboarding-own-line">{ownLineIdeas(lang, reasons)}</label>
                                <textarea
                                    id="onboarding-own-line"
                                    ref={ownRef}
                                    value={ownText}
                                    onChange={(e) => setOwnText(e.target.value)}
                                    onKeyDown={(e) => {
                                        // Not while an IME is still putting a syllable together
                                        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                                            e.preventDefault();
                                            run('own');
                                        }
                                    }}
                                    rows={2}
                                    maxLength={OWN_LINE_MAX}
                                    enterKeyHint="go"
                                    placeholder={`In ${langName(lang)} or English`}
                                />
                                <button type="submit" className={styles.primary} disabled={!ownText.trim()}>Break it down</button>
                            </form>
                            <div className={styles.ours}>
                                <span className={styles.label}>Or start with one of ours</span>
                                <button type="button" className={styles.oursLine} onClick={() => run('ours')}>
                                    <span className={styles.rowText}>
                                        <strong lang={first.lang}>{first.text}</strong>
                                        <small>{first.en}</small>
                                    </span>
                                    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M7.5 4l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                                </button>
                            </div>
                        </div>
                        <div className={styles.foot}>
                            <button type="button" className={styles.textButton} onClick={later}>{afterBreakdown ? 'Back to my sentence' : 'Later'}</button>
                        </div>
                    </>
                )}

                {step === 'plan' && first && !askOwn && (
                    <>
                        <div className={styles.body}>
                            <div className={styles.planHead}>
                                <Mascot pose="celebrate" size={84} />
                                <div>
                                    <span className={styles.ready}>Plan ready</span>
                                    <h2 id="onboarding-title" className={styles.title}>Here&apos;s your plan{firstName ? `, ${firstName}` : ''}</h2>
                                </div>
                            </div>
                            <ol className={styles.steps}>
                                <li>
                                    <span className={styles.dot}>1</span>
                                    <span className={styles.rowText}>
                                        <strong>{lines === 1 ? '1 line a day' : `${lines} lines a day`}</strong>
                                        <small>From {reasonsPhrase(lang, reasons)}, {levelPhrase(lang, level)}.</small>
                                    </span>
                                </li>
                                <li>
                                    <span className={`${styles.dot} ${styles.keep}`}>2</span>
                                    <span className={styles.rowText}>
                                        <strong>Keep the words you want</strong>
                                        <small>Tap + on any word and it goes in your deck.</small>
                                    </span>
                                </li>
                                <li>
                                    <span className={`${styles.dot} ${styles.rev}`}>3</span>
                                    <span className={styles.rowText}>
                                        <strong>See them again tomorrow</strong>
                                        <small>{emailOffer && morningEmail ? 'A one-minute review, and your lines by email at 8 AM.' : 'A one-minute review, and new lines on your Home page.'}</small>
                                    </span>
                                </li>
                            </ol>
                            <div className={styles.firstLine}>
                                <div className={styles.firstLineHead}>
                                    <span className={styles.label}>Your first line</span>
                                    {from && <span className={styles.chip}>From {from}</span>}
                                </div>
                                <strong lang={first.lang}>{first.text}</strong>
                                <span>{first.en}</span>
                            </div>
                        </div>
                        <div className={styles.foot}>
                            <button type="button" className={styles.primary} onClick={() => run('ours')} autoFocus>Break it down</button>
                            <button type="button" className={styles.textButton} onClick={later}>{afterBreakdown ? 'Back to my sentence' : 'Later'}</button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
