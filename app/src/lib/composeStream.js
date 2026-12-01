// Reads the newline-delimited JSON from POST /api/compose/set and calls
// onEvent for each line as it arrives ({type: 'start' | 'prompt' | 'done' | 'error'}).
// Resolves when the stream ends. A plain JSON error reply becomes one 'error' event.
export async function readSetStream(body, onEvent) {
    let res;
    try {
        res = await fetch('/api/compose/set', {
            method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        });
    } catch {
        onEvent({ type: 'error', error: 'Could not reach Hanbok. Check your connection and try again.' });
        return;
    }
    const type = res.headers.get('content-type') || '';
    if (!type.includes('ndjson') || !res.body) {
        const d = await res.json().catch(() => ({}));
        onEvent({ type: 'error', error: d.error || 'Could not start. Please try again.', empty: d.empty });
        return;
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    const flush = (final) => {
        let nl;
        while ((nl = buffer.indexOf('\n')) >= 0) {
            const line = buffer.slice(0, nl).trim();
            buffer = buffer.slice(nl + 1);
            if (line) { try { onEvent(JSON.parse(line)); } catch { /* partial line */ } }
        }
        if (final && buffer.trim()) { try { onEvent(JSON.parse(buffer)); } catch { /* ignore */ } buffer = ''; }
    };
    for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        flush(false);
    }
    flush(true);
}
