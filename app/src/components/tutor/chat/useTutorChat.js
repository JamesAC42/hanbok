'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { track } from '@/lib/analytics';
import { tutorEvent } from '@/lib/tutorEvents';
import { forgetTutorSentence, holdTutorSentence, peekTutorSentence, releaseTutorSentence } from '@/lib/tutorSentence';
import { streamTutorReply, tooLong } from '@/lib/tutorStream';
import { claimTutorTry, hasTutorTry } from '@/lib/tutorTry';

const getJson = async (url) => {
    const res = await fetch(url, { credentials: 'include' });
    return res.ok ? res.json() : null;
};

// The id stashed on the way in from a breakdown, or an old `?sentenceId=` link.
export const waitingSentenceId = () => (typeof window === 'undefined' ? null : peekTutorSentence(window.location.search));

const setUrl = (conversationId) => {
    const url = new URL(window.location);
    ['sentenceId', 'conversation', 'view'].forEach((k) => url.searchParams.delete(k));
    if (conversationId) url.searchParams.set('conversation', String(conversationId));
    window.history.replaceState({}, '', url);
};

const questionsIn = (messages) => messages.filter((m) => m.role === 'user').length;

// Everything the Tutor page knows and does: the list of chats, the open one,
// the sentence it is about, the plan's limits, and asking Horang.
export default function useTutorChat({ user, t }) {
    const [chats, setChats] = useState(null); // null until loaded
    const [limits, setLimits] = useState(null);
    const [current, setCurrent] = useState(null);
    const [messages, setMessages] = useState([]);
    const [live, setLive] = useState(null); // the reply so far, while Horang writes
    const [opening, setOpening] = useState(false);
    const [notice, setNotice] = useState('');
    const [language, setLanguage] = useState('ko');
    const [sentence, setSentence] = useState(null); // from a breakdown, before the chat starts
    const [sentenceChats, setSentenceChats] = useState(null); // { count, maxAllowed, canCreateMore }
    // Goes up whenever another chat is opened, so a reply still coming in for
    // the last one isn't written into this one.
    const view = useRef(0);
    const pickedLanguage = useRef(false);
    const busy = live !== null;

    const loadChats = useCallback(async () => {
        const data = await getJson('/api/conversations').catch(() => null);
        setChats((old) => data?.conversations || old || []);
        return data?.conversations || [];
    }, []);

    const loadLimits = useCallback(async () => {
        const data = await getJson('/api/conversations/limits').catch(() => null);
        if (data?.limits) setLimits(data.limits);
    }, []);

    const countSentenceChats = useCallback(async (sentenceId) => {
        const data = await getJson(`/api/sentences/${sentenceId}/conversations/count`).catch(() => null);
        if (data) setSentenceChats(data);
    }, []);

    const open = useCallback(async (conversationId) => {
        const mine = ++view.current;
        tutorEvent('conversation_open', {}, conversationId);
        setOpening(true);
        setNotice('');
        const data = await getJson(`/api/conversations/${conversationId}`).catch(() => null);
        if (mine !== view.current) return;
        setOpening(false);
        if (!data?.conversation) {
            setNotice("That chat didn't open. Try again in a moment.");
            return;
        }
        const { conversation } = data;
        setLive(null);
        setCurrent(conversation);
        setMessages(conversation.messages || []);
        setLanguage(conversation.sentence?.originalLanguage || conversation.targetLanguage || 'ko');
        forgetTutorSentence();
        setUrl(conversation.conversationId);
    }, []);

    const openSentence = useCallback(async (id) => {
        const data = await getJson(`/api/sentences/${id}`).catch(() => null);
        if (data?.sentence) {
            setSentence(data.sentence);
            // Talk about the sentence in its own language, not the default.
            if (data.sentence.originalLanguage) setLanguage(data.sentence.originalLanguage);
        }
        // The link may carry a publicId; conversations use the numeric id.
        const numericId = data?.sentence?.sentenceId ?? (/^\d+$/.test(String(id)) ? id : null);
        if (numericId) countSentenceChats(numericId);
    }, [countSentenceChats]);

    useEffect(() => {
        holdTutorSentence();
        waitingSentenceId();
        return () => releaseTutorSentence();
    }, []);

    // First load: the chat or sentence they came for, or a blank start in the
    // language of their last chat.
    const userId = user?.userId;
    useEffect(() => {
        if (!userId) return;
        loadLimits();
        const wanted = new URLSearchParams(window.location.search).get('conversation');
        const sentenceId = waitingSentenceId();
        loadChats().then((list) => {
            if (hasTutorTry() || wanted || sentenceId || pickedLanguage.current || !list[0]) return;
            setLanguage(list[0].sentence?.originalLanguage || list[0].targetLanguage || 'ko');
        });
        if (hasTutorTry()) {
            // The free question asked on the signed-out page becomes this
            // account's first chat, opened so they can keep going in it.
            claimTutorTry().then((conversationId) => {
                // kept: it failed and stays saved in this browser for the next visit.
                track('tutor_try_claim', { ok: !!conversationId, kept: !conversationId && hasTutorTry() });
                if (!conversationId) return;
                open(conversationId);
                loadChats();
                loadLimits();
            });
        } else if (wanted) {
            open(parseInt(wanted, 10));
        } else if (sentenceId) {
            openSentence(sentenceId);
        }
    }, [userId, loadChats, loadLimits, open, openSentence]);

    const startNew = useCallback(() => {
        view.current += 1;
        tutorEvent('new_chat');
        forgetTutorSentence();
        setUrl(null);
        setCurrent(null);
        setMessages([]);
        setLive(null);
        setNotice('');
        setSentence(null);
        setSentenceChats(null);
    }, []);

    const pickLanguage = useCallback((code) => {
        pickedLanguage.current = true;
        setLanguage(code);
        tutorEvent('language_change', { on: code });
    }, []);

    // Why they can't send right now: { reason, text }, or null.
    const block = (() => {
        if (!limits) return null;
        if (current) {
            if (questionsIn(messages) < limits.maxUserMessages) return null;
            return { reason: 'messages', text: t('tutor.limits.messageLimitReached').replace('{limit}', limits.maxUserMessages) };
        }
        if (!limits.canCreateConversation) return { reason: 'monthly', text: t('tutor.limits.monthlyLimitReached') };
        if (!sentence && !waitingSentenceId() && !limits.canCreateBlankConversation) return { reason: 'free_blank', text: t('tutor.limits.freeUserRestriction') };
        if (sentence && sentenceChats && !sentenceChats.canCreateMore) {
            return { reason: 'per_sentence', text: t('tutor.sentencePreview.limitReached').replace('{count}', sentenceChats.count).replace('{maxAllowed}', sentenceChats.maxAllowed) };
        }
        return null;
    })();

    // Resolves true once Horang has answered, false if the question didn't go
    // through (so the page can put it back in the box).
    const ask = async (text) => {
        const content = text.trim();
        if (!content || busy) return false;
        if (block) {
            tutorEvent('limit_hit', { reason: block.reason }, current?.conversationId || null);
            setNotice(block.text);
            return false;
        }
        const long = tooLong(content);
        if (long) {
            setNotice(long);
            return false;
        }
        const mine = view.current;
        const here = () => mine === view.current;
        const before = messages;
        setNotice('');
        setLive('');
        setMessages([...before, { role: 'user', content, timestamp: new Date() }]);
        try {
            let id = current?.conversationId;
            if (!id) {
                const rawId = waitingSentenceId();
                const sentenceId = sentence?.sentenceId ?? (rawId ? parseInt(rawId, 10) : null);
                const res = await fetch('/api/conversations', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({ initialMessage: content, sentenceId, targetLanguage: language, responseLanguage: 'en', skipAiResponse: true }),
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok || !data.conversation) throw new Error(data.message || data.error?.message || t('tutor.errors.createFailed'));
                track('tutor_start', { fromSentence: !!sentenceId });
                id = data.conversation.conversationId;
                if (here()) {
                    setCurrent({ ...data.conversation, sentence });
                    setUrl(id);
                }
                loadChats();
            }
            const reply = await streamTutorReply(id, {
                role: 'user',
                content,
                targetLanguage: language,
                responseLanguage: 'en',
                isFirstMessage: !current,
                parts: true,
            }, { onText: (soFar) => { if (here()) setLive(soFar); } });
            if (here()) {
                setMessages((list) => [...list, { role: 'assistant', content: reply.content, messageId: reply.messageId, timestamp: reply.timestamp }]);
                setLive(null);
                // The server says when to ask "How is Horang helping?".
                if (reply.askRating) setCurrent((c) => (c ? { ...c, askRating: true } : c));
            }
            loadChats();
            loadLimits();
            return true;
        } catch (e) {
            if (here()) {
                setMessages(before);
                setLive(null);
                setNotice(typeof e.message === 'string' && e.message ? e.message : t('tutor.errors.sendFailed'));
            }
            return false;
        }
    };

    const remove = async (conversationId) => {
        if (!window.confirm(t('tutor.deleteConfirm'))) return;
        const res = await fetch(`/api/conversations/${conversationId}`, { method: 'DELETE', credentials: 'include' }).catch(() => null);
        if (!res?.ok) {
            setNotice(t('tutor.deleteFailed'));
            return;
        }
        tutorEvent('conversation_delete', {}, conversationId);
        if (current?.conversationId === conversationId) {
            view.current += 1;
            setCurrent(null);
            setMessages([]);
            setLive(null);
            setUrl(null);
        }
        loadChats();
    };

    return {
        chats, limits, current, messages, live, busy, opening, notice, language, sentence, sentenceChats, block,
        questionsLeft: limits && current ? Math.max(0, limits.maxUserMessages - questionsIn(messages)) : null,
        ask, open, remove, startNew, pickLanguage,
        clearNotice: () => setNotice(''),
        rated: () => setCurrent((c) => (c ? { ...c, askRating: false } : c)),
    };
}
