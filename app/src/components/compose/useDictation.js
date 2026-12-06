'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { composeEvent } from '@/lib/composeEvents';

const MAX_MS = 20000;

const pickMime = () => {
    if (typeof MediaRecorder === 'undefined') return null;
    for (const m of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg']) {
        if (MediaRecorder.isTypeSupported?.(m)) return m;
    }
    return '';
};

const toBase64 = (blob) => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = reject;
    r.readAsDataURL(blob);
});

// Hold-free dictation: tap to start, tap to stop (or it stops at 20s), then
// the clip is transcribed on the server in the language being studied.
export default function useDictation({ language, onText }) {
    const [state, setState] = useState('idle'); // idle | recording | working
    const [error, setError] = useState(null);
    const [ms, setMs] = useState(0);
    const rec = useRef(null);
    const chunks = useRef([]);
    const timer = useRef(null);
    const started = useRef(0);
    const supported = typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && pickMime() !== null;

    const cleanup = () => {
        clearInterval(timer.current);
        rec.current?.stream?.getTracks().forEach((t) => t.stop());
    };
    useEffect(() => cleanup, []);

    const stop = useCallback(() => {
        if (rec.current && rec.current.state === 'recording') rec.current.stop();
    }, []);

    const start = useCallback(async () => {
        setError(null);
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
            composeEvent('mic_start');
            const mime = pickMime();
            const r = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
            chunks.current = [];
            r.ondataavailable = (e) => { if (e.data?.size) chunks.current.push(e.data); };
            r.onstop = async () => {
                cleanup();
                const blob = new Blob(chunks.current, { type: r.mimeType || mime || 'audio/webm' });
                setState('working');
                try {
                    const res = await fetch('/api/compose/transcribe', {
                        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ audio: await toBase64(blob), mime: blob.type, language }),
                    });
                    const d = await res.json();
                    if (!d.success) throw new Error(d.error || 'Could not hear that.');
                    if (d.text) {
                        composeEvent('mic_text', { n: d.text.length });
                        onText(d.text);
                    } else {
                        composeEvent('mic_failed', { reason: 'empty' });
                        setError('We did not catch any words. Try again a little closer to the mic.');
                    }
                } catch (e) {
                    composeEvent('mic_failed', { reason: 'error' });
                    setError(e.message || 'Could not hear that.');
                } finally {
                    setState('idle');
                }
            };
            rec.current = r;
            r.start();
            started.current = Date.now();
            setMs(0);
            setState('recording');
            timer.current = setInterval(() => {
                const t = Date.now() - started.current;
                setMs(t);
                if (t >= MAX_MS) stop();
            }, 200);
        } catch {
            setError('Allow microphone access to answer out loud.');
            composeEvent('mic_denied');
            setState('idle');
        }
    }, [language, onText, stop]);

    const toggle = useCallback(() => (state === 'recording' ? stop() : state === 'idle' ? start() : null), [state, start, stop]);

    return { state, error, ms, maxMs: MAX_MS, supported, toggle, clearError: () => setError(null) };
}
