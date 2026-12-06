// Logs what people do around Compose to our own server (for the admin Compose
// tab) and to Umami. Never throws and never blocks the page.
import { track } from '@/lib/analytics';

const VISITOR_KEY = 'composeVisitor';

const visitorId = () => {
    try {
        let id = localStorage.getItem(VISITOR_KEY);
        if (!id) {
            id = `v-${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;
            localStorage.setItem(VISITOR_KEY, id);
        }
        return id;
    } catch {
        return undefined;
    }
};

// Touch screen or not, so phone and desktop can be told apart in the event counts.
const device = () => {
    try { return window.matchMedia('(pointer: coarse)').matches ? 'touch' : 'desktop'; } catch { return undefined; }
};

export const composeEvent = (type, extra = {}, setId = null) => {
    if (typeof window === 'undefined') return;
    const meta = { ...extra, device: device() };
    track(`compose_${type}`, meta);
    try {
        fetch('/api/compose/event', {
            method: 'POST',
            credentials: 'include',
            keepalive: true,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ type, meta, setId: setId || undefined, visitorId: visitorId() }),
        }).catch(() => {});
    } catch { /* never break the page */ }
};
