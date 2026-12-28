import test, { beforeEach } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { cleanInviteCode, clearInviteCode, readInviteCode, saveInviteCode } from '../src/lib/inviteCode.js';
import { isPrivatePath } from '../src/lib/privatePages.js';

const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
const DAY = 24 * 60 * 60 * 1000;

beforeEach(() => {
    const store = new Map();
    globalThis.localStorage = {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k),
    };
});

test('invite codes: same shape as the server makes, nothing else', () => {
    assert.strictEqual(cleanInviteCode('K7MW3XQ9 '), 'k7mw3xq9');
    // i, l, o, 0 and 1 are never in a code: too easy to misread.
    for (const bad of ['k7mw3xq', 'k7mw3xq99', 'k7mw3xo9', '<script>', '', null, undefined, 12345678]) {
        assert.strictEqual(cleanInviteCode(bad), null, String(bad));
    }
    const server = readFileSync(new URL('../../server/lib/inviteCodes.js', import.meta.url), 'utf8');
    assert.ok(server.includes('a-hjkmnp-z2-9'), 'app and server agree on the letters');
});

test('the code waits 30 days for a sign-up, then is forgotten', () => {
    const now = Date.now();
    saveInviteCode('k7mw3xq9', now);
    assert.strictEqual(readInviteCode(now + 29 * DAY), 'k7mw3xq9');
    assert.strictEqual(readInviteCode(now + 31 * DAY), null);
    clearInviteCode();
    assert.strictEqual(readInviteCode(now), null);
});

test('a bad code never replaces a good one', () => {
    saveInviteCode('k7mw3xq9');
    saveInviteCode('nope');
    assert.strictEqual(readInviteCode(), 'k7mw3xq9');
    localStorage.setItem('hanbokInvite', '{broken');
    assert.strictEqual(readInviteCode(), null);
});

test('sign-up sends the code, and the stored first touch never holds it', () => {
    const src = read('lib/analytics.js');
    assert.match(src, /friend \? \{ \.\.\.\(attribution \|\| \{\}\), friend \} : attribution/);
    assert.match(src, /const attribution = readAttribution\(\) \|\| \{\};\s+if \(heardFrom\)/);
    assert.match(src, /attribution\.landingPath = invited \? '\/invite'/);
});

test('invite pages stay out of search', () => {
    assert.match(read('app/invite/[code]/page.jsx'), /robots: \{ index: false, follow: false \}/);
    assert.ok(!isPrivatePath('/invite/k7mw3xq9'));
});

test('the card: after a saved word only, under the Keep box, one offer at a time', () => {
    const card = read('components/analysis/InviteCard.jsx');
    assert.match(card, /addEventListener\('hanbok:word-saved', onSaved\)/);
    assert.match(card, /card\.always \|\| !trialCardShows\(user\)/);
    const next = read('components/analysis/NextSteps.jsx');
    const at = (s) => next.lastIndexOf(s);
    assert.ok(at('<KeepBox') < at('<InviteCard') && at('<InviteCard') < at('<TrialCard'));
    // It is only ever drawn inside a breakdown: no popup, no banner.
    for (const file of ['components/ClientLayoutWrapper.jsx', 'components/interstitials/Interstitials.jsx']) {
        assert.ok(!/[Ii]nvite(Card|Section)/.test(read(file)), file);
    }
});

test('no popup, sale strip or trial sheet opens over the invite page', () => {
    assert.match(read('lib/lifetimeSale.js'), /HIDDEN_ON = .*\binvite\b/);
    const welcome = read('components/WelcomeFirstBreakdown.jsx');
    assert.match(welcome, /if \(onInvitePage\(pathname\)\) \{\s+planLater\(\);\s+return;/);
    assert.match(welcome, /startsWith\('\/pricing'\) \|\| onInvitePage/);
});

test('a free month is not called a trial or a paid plan', () => {
    assert.match(read('app/profile/page.jsx'), /!onTrial && !onGift && \(!user\.lifetime/);
    assert.match(read('components/ResumeCheckout.jsx'), /!user\.plusGiftEndsAt/);
    assert.match(read('app/delete-account/page.jsx'), /!user\.plusGiftEndsAt/);
});
