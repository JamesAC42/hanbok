'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Dashboard from '@/components/Dashboard';
import Tiger from '@/components/Tiger';
import { useLanguage } from '@/contexts/LanguageContext';
import { track } from '@/lib/analytics';
import { isPlayStoreApp } from '@/lib/pwa';
import { startCheckout, PRICE_IDS } from '@/lib/checkout';
import { sentenceHref } from '@/lib/sentenceLink';
import { tutorEvent } from '@/lib/tutorEvents';
import { languageName } from '@/content/tutor/starters';
import ReplyFeedback from '@/components/tutor/ReplyFeedback';
import TutorRating from '@/components/tutor/TutorRating';
import TutorReply from '@/components/tutor/parts/TutorReply';
import { PartsProvider } from '@/components/tutor/parts/PartsContext';
import useReplyKit, { wordsIn } from '@/components/tutor/parts/useReplyKit';
import { waitingSentenceId } from './useTutorChat';
import Icon from './Icons';
import Panel from './Panel';
import ChatList from './ChatList';
import Notebook from './Notebook';
import Start, { FreeStart, translationOf } from './Start';
import styles from '@/styles/pages/tutor.module.scss';

const Horang = ({ children }) => (
    <div className={styles.horang}>
        <div className={styles.who}><Tiger pose="happy" size={34} label="" /><strong>Horang</strong></div>
        <div className={styles.says}>{children}</div>
    </div>
);

// The Tutor for signed-in learners: the chat, past chats beside it, and a
// notebook of what the chat has taught (components/tutor/chat/useTutorChat
// holds the data).
export default function TutorApp({ chat, user }) {
    const { t, supportedLanguages } = useLanguage();
    const { current, messages, live, busy, language, sentence, block, limits } = chat;
    const [text, setText] = useState('');
    const [panel, setPanel] = useState(null); // 'chats' | 'notebook', on narrower screens
    const [results, setResults] = useState([]); // true for right first try
    const bodyRef = useRef(null);
    const inputRef = useRef(null);
    const conversationId = current?.conversationId || null;

    const words = useMemo(() => wordsIn(messages.filter((m) => m.role === 'assistant').map((m) => m.content)), [messages]);
    const about = current ? current.sentence : sentence;
    const aboutId = about?.sentenceId ?? current?.sentenceId ?? null;
    const source = useMemo(() => (about && aboutId ? { ...about, sentenceId: aboutId } : null), [about, aboutId]);
    const kit = useReplyKit({ language, words, sentence: source });
    const name = languageName(language, supportedLanguages);
    const closePanel = useCallback(() => setPanel(null), []);

    const ask = async (question, from) => {
        if (from) tutorEvent(`part_${from}`, {}, conversationId);
        const typed = !from;
        if (typed) setText('');
        const ok = await chat.ask(question);
        // Give back what they typed if it didn't go through.
        if (!ok) setText((now) => now || question);
    };

    const save = async (list) => {
        const count = await kit.save(list);
        if (count) tutorEvent('part_save', { on: String(count) }, conversationId);
    };
    const onDone = (kind, right) => {
        setResults((r) => [...r, right]);
        tutorEvent('part_done', { on: kind, reason: right ? 'first_try' : 'retry' }, conversationId);
    };

    // The newest question goes to the top of the chat and its answer comes in
    // under it, so a long answer is read from its start.
    const asked = messages.filter((m) => m.role === 'user').length;
    useEffect(() => {
        const box = bodyRef.current;
        const q = box?.querySelector('[data-newest]');
        if (!q) return;
        const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        box.scrollTo({ top: q.offsetTop - 12, behavior: calm ? 'auto' : 'smooth' });
    }, [asked, conversationId]);

    const openChat = (id) => { closePanel(); setResults([]); chat.open(id); };
    const startNew = () => { closePanel(); setResults([]); setText(''); chat.startNew(); };
    const fill = (start) => {
        setText(start);
        requestAnimationFrame(() => { inputRef.current?.focus(); inputRef.current?.setSelectionRange(start.length, start.length); });
    };

    const inPlayApp = typeof window !== 'undefined' && isPlayStoreApp();
    const trialDays = inPlayApp ? 0 : (user?.plusCardTrialDays || 0);
    const needsSentence = !current && !chat.opening && block?.reason === 'free_blank' && !waitingSentenceId();
    // A free account might need the card above: wait for the limits to know.
    const waiting = chat.opening || (!limits && !about && (user?.tier || 0) === 0);
    const startTrial = async () => {
        track('tutor_free_start', { pick: 'trial' });
        const ok = await startCheckout(PRICE_IDS.PLUS_SUBSCRIPTION, { offer: 'tutorFree' });
        if (!ok) window.location.href = '/pricing';
    };

    const parts = {
        language, play: kit.play, playing: kit.playing, save, saved: kit.saved, onDone,
        send: block ? null : ask, canSend: !busy,
    };
    // Each question with the answers under it, so the newest can fill the screen.
    const turns = [];
    messages.forEach((m) => { if (m.role === 'user' || !turns.length) turns.push([m]); else turns[turns.length - 1].push(m); });
    const notice = chat.notice || kit.note || block?.text || '';
    // Out of chats for this sentence: the way back to the one they had.
    const earlier = !current && block?.reason === 'per_sentence' && (chat.chats || []).find((c) => c.sentenceId === about?.sentenceId);
    const left = chat.questionsLeft;

    const submit = (e) => {
        e.preventDefault();
        if (text.trim() && !busy && !block) ask(text.trim());
    };

    return (
        <Dashboard noScroll>
            <PartsProvider value={parts}>
                <div className={styles.frame}>
                    <div className={styles.app}>
                        <Panel side="chats" title={t('tutor.chatHistory')} open={panel === 'chats'} onClose={closePanel}>
                            <ChatList chats={chat.chats} current={current} limits={limits} block={block} onNew={startNew} onOpen={openChat} onRemove={chat.remove} t={t} />
                        </Panel>

                        <main className={styles.main}>
                            <header className={styles.bar}>
                                <button type="button" className={`${styles.barButton} ${styles.chatsButton}`} onClick={() => setPanel('chats')} aria-label={t('tutor.chatHistory')} title={t('tutor.chatHistory')}><Icon name="chats" /></button>
                                <div className={styles.barTitle}>
                                    {current ? <h1>{current.title}</h1> : <strong>Horang</strong>}
                                </div>
                                {current ? (
                                    <button type="button" className={styles.barNew} onClick={startNew}><Icon name="plus" /><span>New chat</span></button>
                                ) : !about && !needsSentence && (
                                    <select id="tutor-language" className={styles.language} value={language} onChange={(e) => chat.pickLanguage(e.target.value)} aria-label="Language you are learning">
                                        {Object.keys(supportedLanguages).map((code) => <option key={code} value={code}>{languageName(code, supportedLanguages)}</option>)}
                                    </select>
                                )}
                                <button type="button" className={`${styles.barButton} ${styles.notebookButton}`} onClick={() => setPanel('notebook')} aria-label="Notebook" title="Notebook">
                                    <Icon name="notebook" />{words.length > 0 && <b>{words.length}</b>}
                                </button>
                            </header>

                            <div className={styles.body} ref={bodyRef}>
                                {needsSentence ? (
                                    <FreeStart trialDays={trialDays} onTrial={startTrial} />
                                ) : !messages.length ? (
                                    waiting ? null : <Start language={language} languageName={name} sentence={about} blocked={!!block || busy} onAsk={(q) => ask(q)} onFill={fill} />
                                ) : (
                                    <div className={styles.thread}>
                                        {about && (
                                            <Link
                                                href={sentenceHref({ publicId: about.publicId, sentenceId: aboutId })}
                                                className={styles.context}
                                                onClick={() => tutorEvent('view_analysis', {}, conversationId)}
                                            >
                                                <b lang={about.originalLanguage}>{about.text}</b>
                                                {translationOf(about) && <span>{translationOf(about)}</span>}
                                                <em>See the breakdown</em>
                                            </Link>
                                        )}
                                        {turns.map((turn, i) => {
                                            const newest = i === turns.length - 1;
                                            return (
                                                <div key={i} className={`${styles.turn} ${newest ? styles.newest : ''}`} data-newest={newest ? '' : undefined}>
                                                    {turn.map((m, k) => (m.role === 'user' ? (
                                                        <div key={k} className={styles.me}>{m.content}</div>
                                                    ) : (
                                                        <Horang key={m.messageId ?? k}>
                                                            <TutorReply content={m.content} latest={newest && k === turn.length - 1} />
                                                            <ReplyFeedback conversationId={conversationId} messageId={m.messageId} initial={m.feedback} />
                                                        </Horang>
                                                    )))}
                                                    {newest && busy && (
                                                        <Horang>
                                                            {live ? <TutorReply content={live} streaming /> : <span className={styles.typing} role="status" aria-label={t('tutor.messages.aiThinking')}><i /><i /><i /></span>}
                                                        </Horang>
                                                    )}
                                                    {newest && current?.askRating && !busy && <TutorRating key={conversationId} conversationId={conversationId} onDone={chat.rated} />}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            {!needsSentence && (
                                <div className={styles.foot}>
                                    {notice ? (
                                        <p className={styles.notice} role="status">
                                            {notice} {earlier && <button type="button" onClick={() => openChat(earlier.conversationId)}>Open your chat</button>} {block && limits?.tier < 2 && !inPlayApp && <Link href="/pricing">See plans</Link>}
                                        </p>
                                    ) : left !== null && left > 0 && left <= 3 && (
                                        <p className={styles.left}>{left} {left === 1 ? 'question' : 'questions'} left in this chat</p>
                                    )}
                                    <form className={styles.composer} onSubmit={submit}>
                                        <textarea
                                            id="tutor-question"
                                            ref={inputRef}
                                            rows={1}
                                            value={text}
                                            disabled={!!block}
                                            placeholder={block ? t('tutor.messages.inputDisabled') : about && !current ? 'Ask about this sentence…' : `Ask about ${name}…`}
                                            onChange={(e) => { setText(e.target.value); if (chat.notice) chat.clearNotice(); }}
                                            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e); }}
                                            aria-label="Your question for Horang"
                                        />
                                        <button type="submit" disabled={!text.trim() || busy || !!block} aria-label={t('tutor.messages.send')}><Icon name="send" /></button>
                                    </form>
                                </div>
                            )}
                        </main>

                        <Panel side="notebook" title="Notebook" open={panel === 'notebook'} onClose={closePanel}>
                            <Notebook words={words} results={results} />
                        </Panel>
                    </div>
                </div>
            </PartsProvider>
        </Dashboard>
    );
}
