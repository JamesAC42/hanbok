'use client';
import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { track } from '@/lib/analytics';
import { loginHref, rememberNext } from '@/lib/anonSentences';
import Tiger from '@/components/Tiger';
import { PartsProvider } from '@/components/tutor/parts/PartsContext';
import useReplyKit, { wordsIn } from '@/components/tutor/parts/useReplyKit';
import { tutorEvent } from '@/lib/tutorEvents';
import { streamTutorReply } from '@/lib/tutorStream';
import styles from '@/styles/components/sentenceanalyzer/layers.module.scss';

// Only once someone asks: most breakdowns never open an answer.
const TutorReply = dynamic(() => import('@/components/tutor/parts/TutorReply'));

const FALLBACK_QUESTIONS = [
    'Why is this sentence built this way?',
    'How else could I say this?',
    'Which part should I study first?',
];

// "Ask Horangi": ask the tutor about this sentence without leaving the page.
// Uses the normal Tutor conversation (and its monthly limits), so the answer
// can be continued on the Tutor page.
const AskLayer = ({ analysis, language, sentenceId }) => {
    const { user } = useAuth();
    const [question, setQuestion] = useState('');
    const [turns, setTurns] = useState([]); // [{ q, a }], a is null until Horangi starts
    const [conversationId, setConversationId] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const suggestions = (Array.isArray(analysis?.questions) && analysis.questions.filter(q => typeof q === 'string' && q.trim()).length
        ? analysis.questions
        : FALLBACK_QUESTIONS
    ).slice(0, 3);

    const words = useMemo(() => wordsIn(turns.map((turn) => (loading && turn === turns[turns.length - 1] ? '' : turn.a || ''))), [turns, loading]);
    const sentence = useMemo(() => ({ sentenceId, text: analysis?.sentence?.original, analysis }), [sentenceId, analysis]);
    const kit = useReplyKit({ language, words, sentence, canSave: !!user });

    // from: 'next' or 'write' when it came from a part in the last answer.
    const ask = async (text, from) => {
        const q = text.trim();
        if (!q || loading) return;
        if (from) tutorEvent(`part_${from}`, { where: 'breakdown' }, conversationId);
        const answer = (a) => setTurns((list) => [...list.slice(0, -1), { q, a }]);
        setTurns((list) => [...list.filter((turn) => turn.a), { q, a: null }]);
        setError('');
        setLoading(true);
        track('ask_inline', { suggested: suggestions.includes(q), followUp: !!conversationId, language });
        const failed = 'Horangi could not answer just now. Try again in a moment.';
        try {
            // The first question starts a Tutor conversation about this
            // sentence; later ones continue it (free accounts get one
            // conversation per sentence). The reply streams in as it is written.
            let id = conversationId;
            if (!id) {
                const res = await fetch('/api/conversations', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({
                        initialMessage: q,
                        sentenceId: parseInt(sentenceId, 10),
                        targetLanguage: language,
                        responseLanguage: 'en',
                        skipAiResponse: true,
                    }),
                });
                const data = await res.json().catch(() => ({}));
                id = data.conversation?.conversationId;
                if (!res.ok || !data.success || !id) throw new Error(data.message || data.error?.message || failed);
                setConversationId(id);
            }
            const reply = await streamTutorReply(id, {
                role: 'user',
                content: q,
                targetLanguage: language,
                responseLanguage: 'en',
                isFirstMessage: !conversationId,
                parts: true,
            }, { onText: answer });
            answer(reply.content);
            setQuestion('');
        } catch (e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    };

    const parts = {
        language,
        play: kit.play,
        playing: kit.playing,
        saved: kit.saved,
        save: async (list) => {
            const count = await kit.save(list);
            if (count) tutorEvent('part_save', { where: 'breakdown', on: String(count) }, conversationId);
        },
        send: ask,
        canSend: !loading,
        onDone: (kind, right) => tutorEvent('part_done', { where: 'breakdown', on: kind, reason: right ? 'first_try' : 'retry' }, conversationId),
    };

    if (!user) {
        return (
            <div className={styles.layerBody}>
                <div className={styles.askHead}>
                    <Tiger size={48} />
                    <p className={styles.layerLead}>Horangi, the tiger tutor, answers questions about this exact sentence.</p>
                </div>
                <div className={styles.askChips}>
                    {suggestions.map(q => <span key={q} className={styles.askChip}>{q}</span>)}
                </div>
                <Link href={loginHref(true)} className={styles.gateButton} onClick={() => rememberNext()}>Make a free account to ask</Link>
            </div>
        );
    }

    return (
        <div className={styles.layerBody}>
            <div className={styles.askHead}>
                <Tiger size={48} />
                <p className={styles.layerLead}>Ask Horangi anything about this sentence.</p>
            </div>
            <div className={styles.askChips}>
                {suggestions.map(q => (
                    <button key={q} type="button" className={styles.askChip} onClick={() => ask(q)} disabled={loading}>{q}</button>
                ))}
            </div>
            <form className={styles.askForm} onSubmit={e => { e.preventDefault(); ask(question); }}>
                <input
                    id="ask-horangi"
                    className={styles.askInput}
                    value={question}
                    onChange={e => setQuestion(e.target.value)}
                    placeholder="Or type your own question"
                    maxLength={500}
                    disabled={loading}
                />
                <button type="submit" className={styles.askSend} disabled={loading || !question.trim()}>Ask</button>
            </form>

            {turns.length > 0 && (
                <div className={styles.askAnswer} aria-live="polite">
                    <PartsProvider value={parts}>
                        {turns.map((turn, i) => {
                            const last = i === turns.length - 1;
                            return (
                                <div key={i} className={styles.askTurn}>
                                    <p className={styles.askQ}>{turn.q}</p>
                                    {turn.a ? <TutorReply content={turn.a} streaming={last && loading} latest={last} />
                                        : last && loading && <p className={styles.muted}>Horangi is thinking…</p>}
                                </div>
                            );
                        })}
                    </PartsProvider>
                    {kit.note && <p className={styles.wrong}>{kit.note}</p>}
                    {error && (
                        <p className={styles.wrong}>
                            {error}{' '}
                            {user.tier < 2 && /limit|quota|upgrade/i.test(error) && <Link href="/pricing">See plans</Link>}
                        </p>
                    )}
                    {!loading && conversationId && turns[turns.length - 1].a && (
                        <Link href={`/tutor?conversation=${conversationId}`} className={styles.askMore}>Keep asking in Tutor</Link>
                    )}
                </div>
            )}
        </div>
    );
};

export default AskLayer;
