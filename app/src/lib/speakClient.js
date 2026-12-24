// Browser side of a Speak call: microphone + WebRTC to OpenAI (GPT-Live or
// the Realtime API, whichever the server opened). The server opens the call
// (POST /api/speak/session) so the API key and the character's instructions
// stay server-side; this file only moves audio and listens to the data
// channel for captions, tool calls and speaking state.

// GPT-Live sends transcript fragments without turn boundaries, so a pause in
// the fragments ends a line.
const LINE_GAP_MS = 1100;
const YOU_GAP_MS = 1400;
// A character line that starts this soon after their last one, with no word
// from the learner in between, is the same turn and joins that line.
const CONTINUE_MS = 6000;
const LOG_MAX = 800;

// GPT-Live sometimes drops the space between two sentences ("drink.어서").
const joinPiece = (text, piece) => {
    if (!piece) return text;
    if (/[.!?…]["'”’)]?$/.test(text) && /^[\p{L}]/u.test(piece)) return `${text} ${piece}`;
    return text + piece;
};

// Speech-to-text marks noises like "[cough]", sometimes without the closing bracket.
export const cleanSpoken = (t) => String(t || '').replace(/\[[^\]\n]*(\]|$)/g, ' ').replace(/\s{2,}/g, ' ').trim();

// Why a microphone couldn't start, as a short code for the call screen and
// the logs. Browsers name the same failure differently (Firefox, old Chrome).
export const micErrorKind = (e) => {
    const name = String(e?.name || '');
    if (name === 'NoMediaDevices') return 'unsupported';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') return 'denied';
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') return 'none';
    if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') return 'busy';
    return null;
};

const waitForIce = (pc) => new Promise((resolve) => {
    if (pc.iceGatheringState === 'complete') return resolve();
    const done = () => { if (pc.iceGatheringState === 'complete') resolve(); };
    pc.addEventListener('icegatheringstatechange', done);
    setTimeout(resolve, 2500);
});

export class SpeakCall {
    constructor(handlers = {}) {
        this.h = handlers;
        this.pc = null;
        this.dc = null;
        this.mic = null;
        this.audio = null;
        this.sessionId = null;
        this.usage = { inputAudio: 0, inputCachedAudio: 0, inputText: 0, outputAudio: 0, outputText: 0 };
        this.lines = new Map(); // response id -> transcript so far
        this.ended = false;
        this.engine = 'realtime';
        this.live = { line: '', lineId: null, lineTimer: null, you: '', youTimer: null, n: 0 };
        // What GPT-Live actually sent, with times, so odd calls can be replayed (admin call drawer).
        this.log = [];
        this.t0 = Date.now();
    }

    note(kind, text = '') {
        if (this.log.length < LOG_MAX) this.log.push([Date.now() - this.t0, kind, String(text).slice(0, 300)]);
    }

    emit(name, ...args) {
        try { this.h[name]?.(...args); } catch (e) { console.error(e); }
    }

    // Microphone loudness 0..1 for the level ring around the mic button.
    level() {
        if (!this.analyser || this.muted) return 0;
        this.analyser.getByteTimeDomainData(this.levelBuf);
        let sum = 0;
        for (let i = 0; i < this.levelBuf.length; i += 1) { const v = (this.levelBuf[i] - 128) / 128; sum += v * v; }
        const v = Math.min(1, Math.sqrt(sum / this.levelBuf.length) * 4);
        this.trackVoice(v);
        return v;
    }

    // Notes when the learner is audibly talking (a steady quarter second of
    // voice while the character is quiet), since their transcript can arrive
    // after the character has already started answering.
    trackVoice(v) {
        const now = Date.now();
        const dt = Math.min(100, now - (this.voiceTick || now));
        this.voiceTick = now;
        if (v > 0.15 && !this.outLoud()) {
            this.voiceRun = (this.voiceRun || 0) + dt;
            if (this.voiceRun >= 250) {
                // A new burst of voice (the "can't hear you" check counts them).
                if (!(this.voiceAt > now - 1000)) { this.note('v'); this.voiceBursts = (this.voiceBursts || 0) + 1; }
                this.voiceAt = now;
            }
        } else this.voiceRun = 0;
    }

    // Feeds a microphone stream to the level meter (and the "can't hear you" check).
    meter(stream) {
        try {
            if (!this.ctx) return;
            this.micSource?.disconnect();
            this.analyser = this.analyser || this.ctx.createAnalyser();
            this.analyser.fftSize = 512;
            this.micSource = this.ctx.createMediaStreamSource(stream);
            this.micSource.connect(this.analyser);
            this.levelBuf = new Uint8Array(this.analyser.fftSize);
        } catch { this.analyser = null; }
    }

    watchTrack(track) {
        // The system took the microphone away (a phone call, another app) or it was unplugged.
        track.onended = () => { this.note('mic', 'ended'); if (!this.ended) this.emit('onMicProblem', 'ended'); };
        track.onmute = () => { this.note('mic', 'muted'); if (!this.ended) this.emit('onMicProblem', 'muted'); };
        track.onunmute = () => { this.note('mic', 'unmuted'); this.emit('onMicProblem', null); };
    }

    // True when the level meter can be trusted: on iPhones an audio context
    // that wasn't started by a tap stays suspended and reads as silence.
    meterReady() {
        return !!this.analyser && this.ctx?.state === 'running';
    }

    // Wakes the audio context again (call from a tap).
    resumeMeter() {
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    }

    async listMics() {
        try {
            const all = await navigator.mediaDevices.enumerateDevices();
            return all.filter((d) => d.kind === 'audioinput' && d.deviceId)
                .map((d, i) => ({ id: d.deviceId, label: d.label || `Microphone ${i + 1}` }));
        } catch { return []; }
    }

    currentMicId() {
        return this.mic?.getAudioTracks()[0]?.getSettings?.().deviceId || null;
    }

    // Swaps the microphone mid-call without hanging up (no id: the default one).
    async switchMic(deviceId) {
        const next = await navigator.mediaDevices.getUserMedia({
            audio: { ...(deviceId ? { deviceId: { exact: deviceId } } : {}), echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        const track = next.getAudioTracks()[0];
        track.enabled = !this.muted;
        await this.sender?.replaceTrack(track);
        this.mic?.getTracks().forEach((t) => { t.onended = null; t.onmute = null; t.onunmute = null; t.stop(); });
        this.mic = next;
        this.watchTrack(track);
        this.meter(next);
        this.note('mic', 'switched');
    }

    async start({ scenarioId, level, assist, language, nativeLanguage }) {
        // Made before anything is awaited, so it counts as part of the tap that
        // started the call: iPhones keep an audio context made later suspended.
        try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            this.ctx = new Ctx();
            this.ctx.resume?.().catch(() => {});
        } catch { this.ctx = null; /* the level meter is optional */ }
        if (!navigator.mediaDevices?.getUserMedia) {
            // In-app browsers (Instagram, Facebook, TikTok) and pages not on https.
            this.stopLocal();
            const err = new Error('This browser can\'t use the microphone');
            err.name = 'NoMediaDevices';
            throw err;
        }
        try {
            this.mic = await navigator.mediaDevices.getUserMedia({
                audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
            });
        } catch (e) {
            this.stopLocal();
            throw e;
        }
        this.watchTrack(this.mic.getAudioTracks()[0]);
        this.meter(this.mic);
        this.note('mic', `ctx ${this.ctx?.state || 'none'}`);
        const pc = new RTCPeerConnection();
        this.pc = pc;
        this.audio = new Audio();
        this.audio.autoplay = true;
        pc.ontrack = (e) => {
            this.audio.srcObject = e.streams[0];
            this.audio.play?.().catch(() => {});
            // Lets the call wait for the character to finish talking before hanging up.
            try {
                this.outAnalyser = this.ctx.createAnalyser();
                this.outAnalyser.fftSize = 512;
                this.ctx.createMediaStreamSource(e.streams[0]).connect(this.outAnalyser);
            } catch { this.outAnalyser = null; }
        };
        this.sender = pc.addTrack(this.mic.getAudioTracks()[0], this.mic);
        pc.onconnectionstatechange = () => {
            if (['failed', 'disconnected', 'closed'].includes(pc.connectionState) && !this.ended) {
                this.emit('onDrop', pc.connectionState);
            }
        };

        this.dc = pc.createDataChannel('oai-events');
        this.dc.onmessage = (e) => {
            try { this.onEvent(JSON.parse(e.data)); } catch (err) { console.error(err); }
        };
        this.dc.onopen = () => {
            // In case session.started came before the channel opened.
            this.live.openTimer = setTimeout(() => { if (this.engine === 'live' && !this.live.started) this.kickoff(); }, 3000);
            this.emit('onOpen');
        };

        await pc.setLocalDescription(await pc.createOffer());
        await waitForIce(pc);

        const res = await fetch('/api/speak/session', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ scenarioId, level, assist, language, nativeLanguage, sdp: pc.localDescription.sdp }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
            this.stopLocal();
            const err = new Error(data.error || 'Could not start the call');
            err.reachedLimit = !!data.reachedLimit;
            err.allowance = data.allowance;
            throw err;
        }
        this.sessionId = data.sessionId;
        this.engine = data.engine || 'realtime';
        await pc.setRemoteDescription({ type: 'answer', sdp: data.answer });
        return data;
    }

    send(event) {
        if (this.dc?.readyState === 'open') this.dc.send(JSON.stringify(event));
    }

    // A note to the character that the learner didn't say out loud (button presses).
    // `speak` false changes how they behave without asking for a reply.
    nudge(text, { speak = true } = {}) {
        if (this.engine === 'live') {
            this.send({ type: speak ? 'session.commentary.append' : 'session.instructions.append', content: text.slice(0, 1800), delegation_id: null });
            return;
        }
        this.send({ type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text }] } });
        if (speak) this.send({ type: 'response.create' });
    }

    setMuted(muted) {
        this.muted = muted;
        this.mic?.getAudioTracks().forEach((t) => { t.enabled = !muted; });
        if (this.engine === 'live') this.send({ type: muted ? 'session.input_audio.mute' : 'session.input_audio.unmute' });
    }

    // The server seeds the call with a "just connected" turn so the character
    // opens the scene. If they still haven't spoken a few seconds after
    // session.started (commands before it are ignored), nudge them, twice at most.
    kickoff() {
        const L = this.live;
        if (L.started) return;
        L.started = true;
        const go = '(The call just connected. Start the scene now with your opening line.)';
        const quiet = () => !L.n && !L.line && !this.ended;
        L.kickTimer = setTimeout(() => {
            if (!quiet()) return;
            this.nudge(go);
            L.kickTimer = setTimeout(() => { if (quiet()) this.nudge(go); }, 5000);
        }, 3000);
    }

    onLiveEvent(ev) {
        const L = this.live;
        switch (ev.type) {
            case 'session.started':
                this.note('s');
                this.kickoff();
                break;
            case 'session.output_transcript.delta': {
                this.note('o', ev.delta);
                if (!L.lineId) this.startLiveLine();
                L.line = joinPiece(L.line, ev.delta || '');
                L.quietSince = 0;
                this.emit('onHorangText', { id: L.lineId, text: cleanSpoken(L.line), done: false });
                clearTimeout(L.lineTimer);
                L.settled = false;
                L.lineTimer = setTimeout(() => this.endLiveLine(), LINE_GAP_MS);
                break;
            }
            case 'session.input_transcript.delta': {
                this.note('i', ev.delta);
                L.heardAt = Date.now();
                // The learner talking means the character's next words are a new line,
                // even if they were glued onto the last one before this transcript came in.
                if (L.lineId && L.cont) this.splitLiveLine();
                if (!L.youTimer) {
                    // Same turn as the learner's last fragment: keep adding to it.
                    if (L.lastWho === 'you' && L.youId && Date.now() - L.youAt < 6000) L.you = `${L.you} `;
                    else { L.you = ''; L.youId = `u${L.n}-${Date.now()}`; }
                    this.emit('onListening', true);
                }
                L.you += ev.delta || '';
                clearTimeout(L.youTimer);
                L.youTimer = setTimeout(() => this.flushYou(), YOU_GAP_MS);
                break;
            }
            case 'session.delegation.created':
                // No tools on this side: let the character carry on by itself.
                this.send({ type: 'session.thinking.append', delegation_id: ev.delegation?.id || null, content: 'Nothing to look up here. Carry on the conversation yourself.' });
                break;
            case 'session.usage.updated':
                this.usage.seconds = ev.usage?.seconds || this.usage.seconds || 0;
                break;
            case 'session.closed':
                this.note('closed', ev.reason);
                if (!this.ended) this.emit('onDrop', ev.reason);
                break;
            case 'error':
                this.note('error', ev.error?.message || ev.error?.code);
                console.warn('speak error', ev.error);
                this.emit('onError', ev.error);
                break;
            default:
                this.note('x', ev.type);
        }
    }

    // The character started talking: a new line, or more of their last one
    // when they only paused and the learner hasn't said anything since.
    startLiveLine() {
        const L = this.live;
        const now = Date.now();
        // They answered, so whatever the learner said is finished.
        if (L.youTimer) this.flushYou();
        const learnerSpoke = L.heardAt > (L.prevStart || 0) || this.voiceAt > (L.prevAt || 0);
        if (L.lastWho === 'char' && L.prevId && !learnerSpoke && now - L.prevAt < CONTINUE_MS) {
            L.lineId = L.prevId;
            L.cont = true;
            L.contBase = L.prevLine;
            L.line = `${L.prevLine} `;
        } else {
            L.n += 1;
            L.lineId = `l${L.n}`;
            L.cont = false;
            L.contBase = '';
            L.line = '';
        }
        L.lastWho = 'char';
        L.lineStart = now;
        this.note('L+', `${L.lineId}${L.cont ? ' cont' : ''}`);
        this.emit('onLineStart', { id: L.lineId, cont: L.cont });
        this.emit('onSpeaking', true);
    }

    // A line we joined onto the last one turned out to come after the learner
    // spoke: give the new part its own line.
    splitLiveLine() {
        const L = this.live;
        const rest = L.line.slice(L.contBase.length).trim();
        L.n += 1;
        L.lineId = `l${L.n}`;
        L.cont = false;
        L.contBase = '';
        L.line = rest;
        this.note('L/', L.lineId);
        this.emit('onLineStart', { id: L.lineId, cont: false });
        if (rest) this.emit('onHorangText', { id: L.lineId, text: cleanSpoken(rest), done: false });
    }

    flushYou() {
        const L = this.live;
        clearTimeout(L.youTimer);
        L.youTimer = null;
        this.emit('onListening', false);
        const text = cleanSpoken(L.you);
        if (text) {
            L.lastWho = 'you';
            L.youAt = Date.now();
            this.note('Y', text);
            this.emit('onYouText', { id: L.youId, text });
        }
    }

    // True while the character's audio is still playing (the transcript runs ahead of it).
    outLoud() {
        const an = this.outAnalyser;
        if (!an) return false;
        const buf = this.outBuf || (this.outBuf = new Uint8Array(an.fftSize));
        an.getByteTimeDomainData(buf);
        for (let i = 0; i < buf.length; i += 1) if (Math.abs(buf[i] - 128) > 4) return true;
        return false;
    }

    endLiveLine() {
        const L = this.live;
        clearTimeout(L.lineTimer);
        if (!L.lineId) return;
        // A pause in the transcript isn't the end of the line while they're still talking,
        // but the words are all in: say so, so the screen can get ready for the learner's turn.
        // Short gaps between their sentences don't count: the audio has to stay quiet for a moment.
        const now = Date.now();
        if (this.outLoud()) L.quietSince = 0;
        else if (!L.quietSince) L.quietSince = now;
        if ((!L.quietSince || now - L.quietSince < 500) && !this.ended) {
            if (!L.settled && L.line.trim()) {
                L.settled = true;
                this.emit('onHorangText', { id: L.lineId, text: cleanSpoken(L.line), done: false, settled: true });
            }
            L.lineTimer = setTimeout(() => this.endLiveLine(), 100);
            return;
        }
        const id = L.lineId;
        L.lineId = null;
        L.settled = false;
        this.emit('onSpeaking', false);
        if (L.line.trim()) {
            L.lastWho = 'char';
            L.prevId = id;
            L.prevLine = L.line.trim();
            L.prevStart = L.lineStart;
            L.prevAt = Date.now();
            this.note('L.', id);
            this.emit('onHorangText', { id, text: cleanSpoken(L.prevLine), done: true });
        }
    }

    onEvent(ev) {
        if (this.engine === 'live') { this.onLiveEvent(ev); return; }
        switch (ev.type) {
            case 'output_audio_buffer.started':
                this.emit('onSpeaking', true);
                break;
            case 'output_audio_buffer.stopped':
            case 'output_audio_buffer.cleared':
                this.emit('onSpeaking', false);
                break;
            case 'input_audio_buffer.speech_started':
                this.emit('onListening', true);
                break;
            case 'input_audio_buffer.speech_stopped':
                this.emit('onListening', false);
                break;
            case 'response.output_audio_transcript.delta': {
                const text = (this.lines.get(ev.response_id) || '') + (ev.delta || '');
                this.lines.set(ev.response_id, text);
                this.emit('onHorangText', { id: ev.response_id, text, done: false });
                break;
            }
            case 'response.output_audio_transcript.done':
                this.lines.set(ev.response_id, ev.transcript || this.lines.get(ev.response_id) || '');
                this.emit('onHorangText', { id: ev.response_id, text: this.lines.get(ev.response_id), done: true });
                break;
            case 'conversation.item.input_audio_transcription.completed':
                this.emit('onYouText', { id: ev.item_id, text: ev.transcript || '' });
                break;
            case 'response.done':
                this.onResponseDone(ev.response);
                break;
            case 'error':
                console.warn('speak error', ev.error);
                break;
            default:
        }
    }

    onResponseDone(response) {
        const u = response?.usage;
        if (u) {
            const inD = u.input_token_details || {};
            const outD = u.output_token_details || {};
            this.usage.inputAudio += inD.audio_tokens || 0;
            this.usage.inputCachedAudio += inD.cached_tokens_details?.audio_tokens || 0;
            this.usage.inputText += inD.text_tokens || 0;
            this.usage.outputAudio += outD.audio_tokens || 0;
            this.usage.outputText += outD.text_tokens || 0;
        }
        const items = response?.output || [];
        const calls = items.filter((i) => i.type === 'function_call');
        if (!calls.length) return;
        for (const call of calls) {
            let args = {};
            try { args = JSON.parse(call.arguments || '{}'); } catch { /* keep {} */ }
            this.emit('onTool', call.name, args);
            this.send({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id: call.call_id, output: '{"ok":true}' } });
        }
        // A turn that was only tool calls: let Horang carry on talking.
        const spoke = items.some((i) => i.type === 'message');
        const ending = calls.some((c) => c.name === 'end_scene');
        if (!spoke && !ending) this.send({ type: 'response.create' });
    }

    // Resolves once the character has been silent for `quietMs` (their audio,
    // not the transcript, which runs ahead of it), or after `maxMs` at most.
    waitForQuiet({ quietMs = 1300, maxMs = 15000 } = {}) {
        return new Promise((resolve) => {
            const started = Date.now();
            let quietSince = Date.now();
            const buf = new Uint8Array(512);
            const tick = setInterval(() => {
                const an = this.outAnalyser;
                if (!an || this.ended) { clearInterval(tick); resolve(); return; }
                an.getByteTimeDomainData(buf);
                let peak = 0;
                for (let i = 0; i < buf.length; i += 1) peak = Math.max(peak, Math.abs(buf[i] - 128));
                if (peak > 4 || this.live.lineId) quietSince = Date.now();
                if (Date.now() - quietSince >= quietMs || Date.now() - started >= maxMs) { clearInterval(tick); resolve(); }
            }, 100);
        });
    }

    stopLocal() {
        this.ended = true;
        clearTimeout(this.live.lineTimer);
        clearTimeout(this.live.youTimer);
        clearTimeout(this.live.kickTimer);
        clearTimeout(this.live.openTimer);
        try { this.dc?.close(); } catch { /* closed */ }
        try { this.pc?.close(); } catch { /* closed */ }
        this.mic?.getTracks().forEach((t) => t.stop());
        if (this.audio) { this.audio.srcObject = null; }
        if (this.ctx && this.ctx.state !== 'closed') this.ctx.close().catch(() => {});
    }

    // Hang up and tell the server how it went. `beacon` is for page unload.
    async end({ goalsDone = 0, transcript = [], reason = 'user', beacon = false, ...notes } = {}) {
        if (this.ended && !this.sessionId) return null;
        this.stopLocal();
        if (!this.sessionId) return null;
        const id = this.sessionId;
        this.sessionId = null;
        const body = JSON.stringify({ goalsDone, transcript, usage: this.usage, reason, ...notes, ...(this.engine === 'live' ? { log: this.log } : {}) });
        if (beacon && navigator.sendBeacon) {
            navigator.sendBeacon(`/api/speak/session/${id}/end`, new Blob([body], { type: 'application/json' }));
            return null;
        }
        const res = await fetch(`/api/speak/session/${id}/end`, {
            method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body,
        }).catch(() => null);
        return res ? res.json().catch(() => null) : null;
    }
}
