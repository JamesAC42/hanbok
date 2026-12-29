import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TUTOR_PLAN_LIMITS } from '../src/lib/tutorPlans.js';
import { TUTOR_EXAMPLES } from '../src/content/tutor/examples.js';

const require = createRequire(import.meta.url);
const { TIER_LIMITS } = require('../../server/lib/tutorLimits.js');

const appRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(appRoot, rel), 'utf8');

test('the plan numbers on /tutor match the server limits', () => {
    for (const [plan, tier] of [['free', 0], ['basic', 1], ['plus', 2]]) {
        assert.equal(TUTOR_PLAN_LIMITS[plan].monthlyConversations, TIER_LIMITS[tier].monthlyConversations, plan);
        assert.equal(TUTOR_PLAN_LIMITS[plan].maxUserMessages, TIER_LIMITS[tier].maxUserMessages, plan);
    }
    // Free accounts can only start chats from a sentence (conversations.js).
    assert.equal(TUTOR_PLAN_LIMITS.free.blankChats, false);
    const landing = read('src/components/tutor/public/TutorLanding.jsx');
    const free = TIER_LIMITS[0];
    assert.ok(landing.includes(`${free.monthlyConversations} chats a month, ${free.maxUserMessages} questions in each`), 'FAQ free line');
});

test('saved example chats are whole Tutor replies with examples', () => {
    assert.ok(TUTOR_EXAMPLES.length >= 3);
    const ids = new Set();
    for (const ex of TUTOR_EXAMPLES) {
        assert.ok(!ids.has(ex.id), ex.id);
        ids.add(ex.id);
        assert.ok(['ko', 'ja', 'zh'].includes(ex.lang), ex.id);
        assert.ok(ex.turns.length >= 1);
        for (const t of ex.turns) {
            assert.ok(t.q.length > 3 && t.a.length > 200, ex.id);
            assert.match(t.a, /<example>[\s\S]+?<\/example>/, `${ex.id} has a tappable example`);
            assert.equal(/\$\\[a-z]+\$/.test(t.a), false, `${ex.id} has LaTeX left in`);
        }
    }
});

test('the free question claims into the account and checkout is tagged', () => {
    const chat = read('src/components/tutor/chat/useTutorChat.js');
    const tryChat = read('src/components/tutor/public/TryChat.jsx');
    const plans = read('src/components/tutor/public/TutorPlans.jsx');
    assert.match(tryChat, /rememberTutorTry\(done\.tryId\)/);
    assert.match(chat, /claimTutorTry\(\)/);
    assert.match(plans, /rememberCheckout\(priceId, \{ where: 'tutorPage' \}\)/);
    const resume = read('src/components/ResumeCheckout.jsx');
    assert.match(resume, /where: pending\.where/);
});

test('tutor hero art is small enough for a first screen', () => {
    for (const [rel, maxKb] of [['public/images/hero/tutor-desk.webp', 140], ['public/images/hero/tutor-phone-sm.webp', 45]]) {
        const buf = readFileSync(join(appRoot, rel));
        assert.equal(buf.subarray(8, 12).toString('ascii'), 'WEBP', rel);
        assert.ok(buf.length < maxKb * 1024, `${rel} is ${Math.round(buf.length / 1024)} KB`);
    }
});

test('paid accounts skip the sales page without a flash; free accounts get it', async () => {
    const hint = await import('../src/lib/accountHint.js');
    const layout = read('src/app/tutor/layout.jsx');
    const page = read('src/app/tutor/page.jsx');
    const auth = read('src/contexts/AuthContext.jsx');
    const css = read('src/styles/pages/tutorlanding.module.scss');

    assert.equal(hint.accountHint(null), null);
    assert.equal(hint.accountHint({ userId: 1, tier: 0 }), 'free');
    assert.equal(hint.accountHint({ userId: 1, tier: 2 }), 'paid');
    // The inline script is valid JS and uses the shared names.
    assert.doesNotThrow(() => new Function(hint.TUTOR_HINT_SCRIPT));
    assert.ok(hint.TUTOR_HINT_SCRIPT.includes(JSON.stringify(hint.ACCOUNT_HINT_KEY)));
    assert.ok(hint.TUTOR_HINT_SCRIPT.includes(JSON.stringify(hint.TUTOR_APP_CLASS)));
    assert.match(layout, /dangerouslySetInnerHTML=\{\{ __html: TUTOR_HINT_SCRIPT \}\}/);
    assert.match(auth, /saveAccountHint\(user\)/);
    assert.match(page, /classList\.remove\(TUTOR_APP_CLASS\)/);
    assert.ok(css.includes(`:global(html.${hint.TUTOR_APP_CLASS}) .page`));
    // Opening a chat or a sentence still goes to the app for free accounts.
    assert.match(page, /params\.get\('conversation'\) \|\| params\.get\('view'\) === 'chats' \|\| waitingSentenceId\(\) \|\| hasTutorTry\(\)/);
});

test('the hint script hides the page only for people who get the app', async () => {
    const { TUTOR_HINT_SCRIPT, TUTOR_APP_CLASS } = await import('../src/lib/accountHint.js');
    const run = ({ hint, search = '', sentence = null, tryStash = null }) => {
        const classes = new Set();
        const local = { hanbok_account_hint: hint, hanbok_tutor_try: tryStash };
        const env = {
            localStorage: { getItem: (k) => local[k] ?? null },
            sessionStorage: { getItem: (k) => (k === 'hanbok_tutor_sentence' ? sentence : null) },
            location: { search },
            document: { documentElement: { classList: { add: (c) => classes.add(c) } } },
        };
        new Function('localStorage', 'sessionStorage', 'location', 'document', TUTOR_HINT_SCRIPT)(
            env.localStorage, env.sessionStorage, env.location, env.document);
        return classes.has(TUTOR_APP_CLASS);
    };
    assert.equal(run({ hint: null }), false, 'signed out');
    assert.equal(run({ hint: 'paid' }), true);
    assert.equal(run({ hint: 'free' }), false, 'free account, bare visit');
    assert.equal(run({ hint: 'free', search: '?conversation=12' }), true);
    assert.equal(run({ hint: 'free', search: '?view=chats' }), true);
    assert.equal(run({ hint: 'free', sentence: '99' }), true);
    assert.equal(run({ hint: 'free', tryStash: '{}' }), true);
});


test('the saved free question survives a failed claim and is claimed on retry', async () => {
    const store = new Map();
    globalThis.localStorage = {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k),
    };
    const answers = [];
    const calls = [];
    globalThis.fetch = async (url, init) => {
        calls.push(JSON.parse(init.body).tryId);
        const next = answers.shift();
        if (next === 'network') throw new Error('offline');
        return { ok: next.status === 200, status: next.status, json: async () => next.body };
    };
    try {
        const { rememberTutorTry, hasTutorTry, claimTutorTry } = await import('../src/lib/tutorTry.js');
        const tryId = 'b'.repeat(24);
        rememberTutorTry(tryId);
        const fast = { delays: [0] };

        // Server error, then offline, then busy: nothing lost.
        answers.push({ status: 500, body: {} }, 'network', { status: 409, body: { busy: true } });
        assert.equal(await claimTutorTry(fast), null);
        assert.equal(calls.length, 3);
        assert.equal(hasTutorTry(), true, 'kept for the next visit');

        // Next visit: it works, and the question is cleared.
        answers.push({ status: 200, body: { conversationId: 77 } });
        assert.equal(await claimTutorTry(fast), 77);
        assert.equal(hasTutorTry(), false);
        assert.deepEqual(calls, [tryId, tryId, tryId, tryId]);

        // A 200 with nothing to claim (expired, someone else's) also clears it.
        rememberTutorTry(tryId);
        answers.push({ status: 200, body: { conversationId: null } });
        assert.equal(await claimTutorTry(fast), null);
        assert.equal(hasTutorTry(), false);
    } finally {
        delete globalThis.localStorage;
        delete globalThis.fetch;
    }
});
