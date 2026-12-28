import test from 'node:test';
import assert from 'node:assert';
import { requestGoogleLogin, GOOGLE_FAILED } from '../src/lib/googleLogin.js';

const answer = (status, body) => async () => ({ status, json: async () => { if (body === undefined) throw new Error('not JSON'); return body; } });

test('a good sign-in returns the user', async () => {
    const data = { success: true, isNewUser: true, user: { userId: 1 } };
    assert.deepStrictEqual(await requestGoogleLogin('t', null, answer(200, data)), { ok: true, data });
});

test('every failure has a status and something to show', async () => {
    assert.deepStrictEqual(await requestGoogleLogin('t', null, answer(401, { message: 'Authentication failed' })), { ok: false, status: 401, message: GOOGLE_FAILED });
    // nginx answers a dead API with an HTML page
    assert.deepStrictEqual(await requestGoogleLogin('t', null, answer(502)), { ok: false, status: 502, message: GOOGLE_FAILED });
    assert.deepStrictEqual(await requestGoogleLogin('t', null, async () => { throw new TypeError('Failed to fetch'); }), { ok: false, status: 'network', message: GOOGLE_FAILED });
    const linked = 'This email is already linked to a different Google account.';
    assert.strictEqual((await requestGoogleLogin('t', null, answer(409, { success: false, message: linked }))).message, linked);
});
