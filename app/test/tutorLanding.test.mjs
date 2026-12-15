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
    const page = read('src/app/tutor/page.jsx');
    const tryChat = read('src/components/tutor/public/TryChat.jsx');
    const plans = read('src/components/tutor/public/TutorPlans.jsx');
    assert.match(tryChat, /rememberTutorTry\(done\.tryId\)/);
    assert.match(page, /claimTutorTry\(\)/);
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
