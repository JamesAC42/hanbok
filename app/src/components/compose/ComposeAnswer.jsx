'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import useDictation from './useDictation';
import { composeEvent } from '@/lib/composeEvents';
import styles from '@/styles/pages/compose.module.scss';

const GRADING_STEPS = [
    'Reading your sentence…',
    'Checking particles and endings…',
    'Comparing with how a native would say it…',
    'Writing up your feedback…',
];

const PLACEHOLDER = { ko: '한국어로 써 보세요…', ja: '日本語で書いてみて…', zh: '用中文写…', 'zh-TW': '用中文寫…' };

export function GradingCard() {
    const [step, setStep] = useState(0);
    useEffect(() => {
        const t = setInterval(() => setStep((s) => Math.min(s + 1, GRADING_STEPS.length - 1)), 2200);
        return () => clearInterval(t);
    }, []);
    return (
        <div className={`${styles.grading} bp-motion`} role="status" aria-live="polite">
            <img src="/images/mascot/magpie-think.webp" alt="" className={styles.gradingBird} />
            <div>
                <p className={styles.gradingStep}>{GRADING_STEPS[step]}</p>
                <div className={styles.gradingDots} aria-hidden="true">{GRADING_STEPS.map((_, i) => <i key={i} data-on={i <= step ? 'y' : 'n'} />)}</div>
            </div>
        </div>
    );
}

export default function ComposeAnswer({ prompt, language, languageName, initial = '', busy, onSubmit, onReveal }) {
    const [text, setText] = useState(initial);
    const [input, setInput] = useState('typed');
    const [showHints, setShowHints] = useState(false);
    const area = useRef(null);
    // What the last dictation left in the box, and what was typed before it.
    const spoken = useRef({ text: null, before: '' });
    const fc = styles.tl;

    useEffect(() => { setText(initial); setInput('typed'); setShowHints(false); spoken.current = { text: null, before: '' }; area.current?.focus(); }, [prompt.promptId, initial]);

    // Saying it again replaces the last try instead of piling up behind it.
    // Anything typed since then is kept, and the new words go after it.
    const latest = useRef(text);
    latest.current = text;
    const onText = useCallback((said) => {
        const t = latest.current;
        const before = t === spoken.current.text ? spoken.current.before : t.trim();
        const next = before ? `${before} ${said}` : said;
        spoken.current = { text: next, before };
        setText(next);
        setInput('voice');
        area.current?.focus();
    }, []);
    const mic = useDictation({ language, onText });

    const heard = !!text && text === spoken.current.text;

    const submit = () => { if (text.trim() && !busy) onSubmit(text.trim(), input); };
    const onKey = (e) => {
        // Enter checks; Shift+Enter is a new line. Never during IME composition,
        // where Enter just commits the syllable.
        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
            e.preventDefault();
            submit();
        }
    };

    return (
        <>
            <section className={styles.promptCard}>
                <img src="/images/mascot/magpie-teach.webp" alt="" className={styles.promptBird} />
                <div className={styles.promptBody}>
                    <span className={styles.label}>Say this in {languageName}</span>
                    <p className={styles.promptText}>{prompt.native}</p>
                    <div className={styles.promptMeta}>
                        {prompt.context && <span className={styles.contextPill}>💬 {prompt.context}</span>}
                        {prompt.focus?.map((f) => <span key={f} className={`${styles.focusPill} ${fc}`}>{f}</span>)}
                    </div>
                    {prompt.hints?.length > 0 && (
                        showHints ? (
                            <ul className={styles.hints}>
                                {prompt.hints.map((h) => <li key={h.word}><b className={fc}>{h.word}</b> {h.meaning}</li>)}
                            </ul>
                        ) : (
                            <button type="button" className={styles.hintBtn} onClick={() => { composeEvent('hint_open'); setShowHints(true); }}>
                                💡 Show {prompt.hints.length === 1 ? 'a word hint' : `${prompt.hints.length} word hints`}
                            </button>
                        )
                    )}
                </div>
            </section>

            <section className={styles.answerCard} data-busy={busy ? 'y' : 'n'}>
                <label className={styles.label} htmlFor="compose-answer">Your answer</label>
                <textarea
                    id="compose-answer"
                    ref={area}
                    className={`${styles.answerInput} ${fc}`}
                    value={text}
                    onChange={(e) => { setText(e.target.value); if (!e.target.value) setInput('typed'); }}
                    onKeyDown={onKey}
                    placeholder={PLACEHOLDER[language] || `Write it in ${languageName}…`}
                    rows={2}
                    maxLength={400}
                    disabled={busy}
                    lang={language}
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                />
                <div className={styles.answerBar}>
                    {mic.supported && (
                        <button
                            type="button"
                            className={styles.micBtn}
                            data-state={mic.state}
                            onClick={mic.toggle}
                            disabled={busy || mic.state === 'working'}
                            aria-label={mic.state === 'recording' ? 'Stop recording' : 'Say your answer out loud'}
                        >
                            {mic.state === 'working' ? <span className={styles.spinner} aria-hidden="true" /> : (
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                    {mic.state === 'recording'
                                        ? <rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" />
                                        : <path fill="currentColor" d="M12 14a3 3 0 0 0 3-3V5a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2Z" />}
                                </svg>
                            )}
                        </button>
                    )}
                    <span className={styles.micNote}>
                        {mic.state === 'recording' ? `Listening… ${Math.ceil((mic.maxMs - mic.ms) / 1000)}s` : mic.state === 'working' ? 'Writing down what you said…' : mic.error || (heard ? 'Is that right? Press Check, or tap the mic to say it again.' : mic.supported ? 'Type it, or tap the mic and say it' : 'Type your answer')}
                    </span>
                    <button type="button" className={styles.skipBtn} onClick={onReveal} disabled={busy}>I don&apos;t know</button>
                    <button type="button" className={styles.checkBtn} onClick={submit} disabled={busy || !text.trim()}>Check</button>
                </div>
            </section>
        </>
    );
}
