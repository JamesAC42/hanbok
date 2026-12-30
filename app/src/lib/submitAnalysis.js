import { readAnalysisResponse } from './analysisStream.js';

// Sends a breakdown request, and asks again when the connection drops in the
// middle. Phones do that when someone switches apps or leaves wifi while they
// wait. The server finishes the first request anyway, and a second one with the
// same `attempt` id gets that answer (server/lib/repeatAnswers.js), so asking
// again never uses up another free breakdown.
export const TRY_TIMEOUT_MS = 100000;
const WAITS_MS = [1000, 4000];

const newId = () => globalThis.crypto?.randomUUID?.()
    || Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 10).padEnd(8, '0')).join('-');

const isHidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden';
const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

// Wait a moment, and until the page is on screen with a connection again.
const readyAgain = async (ms) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    while (isHidden() || isOffline()) {
        await new Promise((resolve) => {
            const done = () => {
                document.removeEventListener('visibilitychange', done);
                window.removeEventListener('online', done);
                resolve();
            };
            document.addEventListener('visibilitychange', done);
            window.addEventListener('online', done);
        });
    }
};

export const submitAnalysis = async (body, { onPartial, onTry, waits = WAITS_MS, timeoutMs = TRY_TIMEOUT_MS } = {}) => {
    const payload = JSON.stringify({ ...body, attempt: newId() });
    for (let tries = 1; ; tries++) {
        onTry?.(tries);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        // A phone can stop a hidden page's timers and run them all on return, so
        // a timeout after being hidden says nothing about the server.
        let wasHidden = isHidden();
        const onHide = () => { wasHidden = wasHidden || isHidden(); };
        if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onHide);
        try {
            const response = await fetch('/api/submit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: payload,
                signal: controller.signal,
            });
            return await readAnalysisResponse(response, onPartial);
        } catch (error) {
            const wait = waits[tries - 1];
            if (wait === undefined || (error.name === 'AbortError' && !wasHidden)) throw error;
            await readyAgain(wait);
        } finally {
            clearTimeout(timer);
            if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onHide);
        }
    }
};
