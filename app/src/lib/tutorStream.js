// The longest message a chat takes. The server has the same limit
// (MAX_MESSAGE in server/lib/tutorLimits.js) and has the last word.
export const MAX_MESSAGE = 4000;

// What to say about a message that is too long, or '' when it fits.
export const tooLong = (text) => (text.length > MAX_MESSAGE
    ? `That's ${text.length.toLocaleString('en-US')} characters, and Horang can read up to ${MAX_MESSAGE.toLocaleString('en-US')} at a time. Send a shorter part.`
    : '');

// Reads a Tutor reply as it is written, from the server-sent events of
// POST /api/conversations/:id/messages/stream. onText gets the whole reply
// so far after every chunk (the server sends only the new text each time). Resolves with the finished reply
// ({ messageId, content, askRating }) and throws on any error event.
export async function streamTutorReply(conversationId, body, { onText, signal } = {}) {
    return postTutorStream(`/api/conversations/${conversationId}/messages/stream`, body, { onText, signal });
}

// The signed-out page's one free question (POST /api/tutor/try). Same events;
// the finished reply also carries tryId, for the claim after sign-up. A refusal
// (already used, daily cap) throws with err.reason set.
export async function streamTutorTry(body, { onText, signal } = {}) {
    return postTutorStream('/api/tutor/try', body, { onText, signal });
}

async function postTutorStream(url, body, { onText, signal } = {}) {
    const failed = 'Horangi could not answer just now. Try again in a moment.';
    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        credentials: 'include',
        body: JSON.stringify(body),
        signal,
    });
    if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        const err = new Error(data.message || data.error?.message || data.error || failed);
        if (data.reason) err.reason = data.reason;
        throw err;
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
