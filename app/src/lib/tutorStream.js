// Reads a Tutor reply as it is written, from the server-sent events of
// POST /api/conversations/:id/messages/stream. onText gets the whole reply
// so far after every chunk (the server sends only the new text each time). Resolves with the finished reply
// ({ messageId, content, askRating }) and throws on any error event.
export async function streamTutorReply(conversationId, body, { onText, signal } = {}) {
    const failed = 'Horangi could not answer just now. Try again in a moment.';
    const res = await fetch(`/api/conversations/${conversationId}/messages/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        credentials: 'include',
        body: JSON.stringify(body),
        signal,
    });
    if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || data.error?.message || data.error || failed);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let done = null;
    let text = '';

    const handle = (line) => {
        if (!line.startsWith('data: ')) return; // comments and keep-alives
        const raw = line.slice(6).trim();
        if (!raw || raw === '[DONE]') return;
        let data;
        try { data = JSON.parse(raw); } catch { return; }
        if (data.type === 'error' || data.error) throw new Error(data.error || failed);
        if (data.type === 'aiChunk' && typeof data.chunk === 'string') {
            text += data.chunk;
            onText?.(text);
        }
        if (data.type === 'aiComplete') done = data;
    };

    for (;;) {
        const { value, done: ended } = await reader.read();
        if (ended) break;
        buffer += decoder.decode(value, { stream: true });
        // An event can be split across reads, so keep the unfinished line.
        const lines = buffer.split('\n');
        buffer = lines.pop();
        lines.forEach(handle);
    }
    buffer += decoder.decode();
    if (buffer) handle(buffer);

    if (!done) throw new Error(failed);
    return done;
}
