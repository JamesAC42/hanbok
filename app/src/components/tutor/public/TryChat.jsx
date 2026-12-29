'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Tiger from '@/components/Tiger';
import { PartsProvider } from '@/components/tutor/parts/PartsContext';
import TutorReply from '@/components/tutor/parts/TutorReply';
import useReplyKit from '@/components/tutor/parts/useReplyKit';
import { track } from '@/lib/analytics';
import { loginHref, rememberNext } from '@/lib/anonSentences';
import { streamTutorTry } from '@/lib/tutorStream';
import { rememberTutorTry } from '@/lib/tutorTry';
import { PRICE_IDS, startCheckout } from '@/lib/checkout';
import { TUTOR_PLAN_LIMITS } from '@/lib/tutorPlans';
import HorangMessage from './HorangMessage';
import styles from '@/styles/pages/tutorlanding.module.scss';

export const TRY_LANGUAGES = [
    { code: 'ko', name: 'Korean', hello: '안녕!' },
    { code: 'ja', name: 'Japanese', hello: 'こんにちは!' },
    { code: 'zh', name: 'Chinese', hello: '你好!' },
];

// Starter questions per language. Tapping one fills the box; it is still the
// visitor's one live question.
const STARTERS = {
    ko: ['Is it rude to call someone older 너?', 'When do I use 은/는 vs 이/가?', 'What does 아이고 actually mean?'],
    ja: ['What is the difference between は and が?', 'How do I say no politely at work?', 'Why is it 行って and not 行きて?'],
    zh: ['When do I use 了?', 'What is the difference between 的, 得 and 地?', 'How do I order food politely?'],
};

const MAX = 300;

// The hero chat: one free question to Horang, streamed live from the real
// Tutor, then a sign-up that keeps the chat (the answer is claimed into the
// new account on /tutor, see lib/tutorTry). For a signed-in free account
// (`account`) the server saves the answer as a chat right away, and the next
// step is to keep going in it.
export default function TryChat({ prefill, onLanguage, account = null }) {
    const [lang, setLang] = useState('ko');
    const [text, setText] = useState('');
    const [asked, setAsked] = useState(null);
    const [answer, setAnswer] = useState('');
    const [state, setState] = useState('idle'); // idle | asking | done | blocked | error
    const [note, setNote] = useState('');
    const [chatId, setChatId] = useState(null);
    const inputRef = useRef(null);
    const bodyRef = useRef(null);
    const followRef = useRef(true);
    const kit = useReplyKit({ language: lang, canSave: false });

    // Has this visitor already used their free question this week?
    useEffect(() => {
        let gone = false;
        fetch('/api/tutor/try', { credentials: 'include' })
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
                if (gone || !data || data.canAsk !== false || data.reason === 'signedIn') return;
                setState('blocked');
                setNote(data.message || '');
                track('tutor_try_blocked', { reason: data.reason, at: 'load' });
            })
            .catch(() => {});
        return () => { gone = true; };
    }, []);

    // A question picked lower on the page lands here.
    useEffect(() => {
        if (!prefill?.text) return;
        if (prefill.lang) setLang(prefill.lang);
        setText(prefill.text);
        inputRef.current?.focus({ preventScroll: true });
    }, [prefill]);

    const pickLang = (code) => {
        setLang(code);
        onLanguage?.(code);
    };

    const ask = async (raw) => {
        const question = raw.trim().slice(0, MAX);
        if (question.length < 2 || state === 'asking' || state === 'done' || state === 'blocked') return;
        followRef.current = true;
        setAsked(question);
        setAnswer('');
        setNote('');
        setState('asking');
        const started = Date.now();
        track('tutor_try_ask', { lang, starter: STARTERS[lang].includes(question), account: account ? 'free' : 'none' });
        try {
            const done = await streamTutorTry({ question, language: lang, parts: true }, { onText: setAnswer });
            setAnswer(done.content);
            // Signed out: kept for the claim after sign-up. A free account's
            // answer is already a chat in that account.
            if (account) {
                setChatId(done.conversationId || null);
                // The save didn't go through: kept here so /tutor saves it on the way in.
                if (!done.conversationId) rememberTutorTry(done.tryId);
            } else {
                rememberTutorTry(done.tryId);
            }
            setState('done');
            track('tutor_try_answer', { lang, seconds: Math.round((Date.now() - started) / 1000), account: account ? 'free' : 'none' });
        } catch (e) {
            if (e.reason) {
                setState('blocked');
                setAsked(null);
                setNote(e.message);
                track('tutor_try_blocked', { reason: e.reason, at: 'ask' });
            } else {
                setState('error');
                setNote(e.message);
                track('tutor_try_error', { lang });
            }
        }
    };

    // While the answer streams in, keep the question at the top of the chat so
    // the answer is read from its start. Stops once the visitor scrolls.
    useEffect(() => {
        if ((state !== 'asking' && state !== 'done') || !bodyRef.current || !followRef.current) return;
        const q = bodyRef.current.querySelector('[data-asked]');
        if (q) bodyRef.current.scrollTop = Math.max(0, q.offsetTop - 12);
    }, [asked, answer, state]);

    const signUp = (where) => {
        track('tutor_try_signup', { where, state });
        rememberNext('/tutor');
    };

    const tryPlus = async () => {
        track('tutor_free_start', { pick: 'trial', where: 'tryChat' });
        const ok = await startCheckout(PRICE_IDS.PLUS_SUBSCRIPTION, { where: 'tutorPage', offer: 'tutorTry' });
        if (!ok) window.location.href = '/pricing';
    };

    // A suggested follow-up goes where they can ask it: their saved chat, or
    // sign-up, which brings this chat along.
    const followUp = () => {
        if (account) {
            track('tutor_try_continue', { saved: !!chatId, from: 'next' });
            window.location.href = chatId ? `/tutor?conversation=${chatId}` : '/tutor?view=chats';
        } else {
            signUp('next');
            window.location.href = loginHref(true);
        }
    };
    const parts = {
        language: lang,
        play: kit.play,
        playing: kit.playing,
        save: null,
        saved: kit.saved,
        send: followUp,
        canSend: state === 'done',
        onDone: (kind, right) => track('tutor_try_part', { kind, right }),
    };

    const current = TRY_LANGUAGES.find((l) => l.code === lang);
    const canType = state === 'idle' || state === 'error';

    return (
        <div className={`${styles.chat} ${asked && (state === 'asking' || state === 'done') ? styles.chatTall : ''}`} id="ask">
            <div className={styles.chatHead}>
                <Tiger pose="head" size={44} label="" className={styles.chatAvatar} />
                <div className={styles.chatWho}>
                    <strong>Horang</strong>
                    <span>AI tutor</span>
                </div>
            </div>
            <div className={styles.langRow}>
                <span id="tutor-try-lang">Ask about</span>
                <div className={styles.langTabs} role="tablist" aria-labelledby="tutor-try-lang">
                    {TRY_LANGUAGES.map((l) => (
                        <button
                            key={l.code}
                            type="button"
                            role="tab"
                            aria-selected={lang === l.code}
                            className={lang === l.code ? styles.langOn : ''}
                            onClick={() => pickLang(l.code)}
                            disabled={state === 'asking'}
                        >
                            {l.name}
                        </button>
                    ))}
                </div>
            </div>

            <div
                className={styles.chatBody}
                ref={bodyRef}
                aria-live="polite"
                onWheel={() => { followRef.current = false; }}
                onTouchMove={() => { followRef.current = false; }}
            >
                <HorangMessage>
                    {account ? (
                        <p><span lang={lang}>{current.hello}</span> I&apos;m Horang. Ask me anything about {current.name}. Your free question this week gets saved to your chats, so you can ask follow-ups.</p>
                    ) : (
                        <p><span lang={lang}>{current.hello}</span> I&apos;m Horang. Ask me one question about {current.name} and I&apos;ll answer it right here. You don&apos;t need an account.</p>
                    )}
                </HorangMessage>

                {state === 'idle' && (
                    <div className={styles.starters}>
                        {STARTERS[lang].map((q) => (
                            <button key={q} type="button" className={styles.starter} onClick={() => { setText(q); inputRef.current?.focus(); }}>
                                {q}
                            </button>
                        ))}
                    </div>
                )}

                {asked && (
                    <div className={`${styles.msgRow} ${styles.msgMe}`} data-asked>
                        <div className={`${styles.bubble} ${styles.bubbleMe}`}>{asked}</div>
                    </div>
                )}

                {asked && (state === 'asking' || state === 'done') && (
                    <HorangMessage answer>
                        {answer ? (
                            <PartsProvider value={parts}>
                                <TutorReply content={answer} streaming={state === 'asking'} />
                            </PartsProvider>
                        ) : null}
                        {state === 'asking' && (
                            <span className={styles.typing} aria-label="Horang is writing"><i /><i /><i /></span>
                        )}
                    </HorangMessage>
                )}

                {(state === 'blocked' || state === 'error') && note && (
                    <HorangMessage pose="think"><p>{note}</p></HorangMessage>
                )}
            </div>

            {canType ? (
                <form className={styles.askForm} onSubmit={(e) => { e.preventDefault(); ask(text); }}>
                    <label className={styles.srOnly} htmlFor="tutor-try-q">Your question for Horang</label>
                    <textarea
                        id="tutor-try-q"
                        ref={inputRef}
                        rows={1}
                        value={text}
                        maxLength={MAX}
                        placeholder={`Ask about ${current.name}…`}
                        onChange={(e) => setText(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(text); }
                        }}
                    />
                    <button type="submit" disabled={text.trim().length < 2}>Ask</button>
                </form>
            ) : state === 'asking' ? (
                <div className={styles.askNote}>Horang is writing. Tap anything in color to try it.</div>
            ) : account && state === 'done' ? (
                <div className={styles.keepGoing}>
                    {/* A full load, so /tutor opens the chat app on this conversation. */}
                    <a
                        href={chatId ? `/tutor?conversation=${chatId}` : '/tutor?view=chats'}
                        className={styles.keepBtn}
                        onClick={() => track('tutor_try_continue', { saved: !!chatId })}
                    >
                        Keep going in this chat
                    </a>
                    <p>It&apos;s saved in your chats. You can ask {TUTOR_PLAN_LIMITS.free.maxUserMessages - 1} more questions in it.</p>
                </div>
            ) : account ? (
                <div className={styles.keepGoing}>
                    <div className={styles.keepRow}>
                        <Link href="/analyze" className={styles.keepBtnBlue} onClick={() => track('tutor_free_start', { pick: 'breakdown', where: 'tryChat' })}>
                            Break down a sentence
                        </Link>
                        {account.trialDays > 0 && (
                            <button type="button" data-upsell className={styles.keepBtn} onClick={tryPlus}>
                                Try Plus free for {account.trialDays} days
                            </button>
                        )}
                    </div>
                    <p>Ask Horangi under any breakdown, or start blank chats about anything with Plus.</p>
                </div>
            ) : (
                <div className={styles.keepGoing}>
                    <Link href={loginHref(true)} className={styles.keepBtn} onClick={() => signUp('chat')}>
                        {state === 'done' ? 'Sign up free to keep this chat' : 'Make a free account'}
                    </Link>
                    <p>
                        {state === 'done'
                            ? 'Your question and this answer will be waiting in your account, so you can ask follow-ups.'
                            : 'Free accounts ask Horang about any sentence they break down.'}
                    </p>
                </div>
            )}
        </div>
    );
}
