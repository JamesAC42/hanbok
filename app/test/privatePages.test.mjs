import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPrivatePath } from '../src/lib/privatePages.js';

test('pages with tokens in the URL are private', () => {
    for (const p of ['/reset-password/3f2a9c1e-5b7d', '/reset-password', '/verify', '/partners/stats']) {
        assert.equal(isPrivatePath(p), true, p);
    }
});

test('ordinary pages are not private', () => {
    for (const p of ['/', '/pricing', '/partners', '/verifyx', '/phrases/bogo-sipeo', '/korean-sentence-analyzer', '', undefined]) {
        assert.equal(isPrivatePath(p), false, String(p));
    }
});
