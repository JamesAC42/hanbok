import test from 'node:test';
import assert from 'node:assert/strict';
import { loginHref, rememberNext, consumeNext, loginReturnPath, isSafeNextPath } from '../src/lib/anonSentences.js';

const flush = () => new Promise((resolve) => queueMicrotask(resolve));

const install = (pathname = '/phrases/saranghae', search = '') => {
    const store = new Map();
    const sessionStorage = {
        getItem: (key) => (store.has(key) ? store.get(key) : null),
        setItem: (key, value) => { store.set(key, String(value)); },
        removeItem: (key) => { store.delete(key); },
    };
    globalThis.window = { location: { pathname, search }, sessionStorage };
    return store;
};

// The helper keeps one in-memory copy for a second read in the same turn.
test.beforeEach(async () => {
    install();
    consumeNext();
    await flush();
});

test.after(() => {
    delete globalThis.window;
});

test('loginHref is one URL on the server and the client', () => {
    assert.equal(loginHref(true), '/login?signup');
    assert.equal(loginHref(), '/login?signup');
    assert.equal(loginHref(false), '/login');
    const saved = globalThis.window;
    delete globalThis.window;
    assert.equal(loginHref(true), '/login?signup');
    assert.equal(loginHref(false), '/login');
    globalThis.window = saved;
});

test('rememberNext stores the current path and consumeNext reads it once per turn', async () => {
    install('/phrases/saranghae', '?v=1');
    rememberNext();
    assert.equal(window.sessionStorage.getItem('hanbok_login_next'), '/phrases/saranghae?v=1');
    assert.equal(consumeNext(), '/phrases/saranghae?v=1');
    assert.equal(window.sessionStorage.getItem('hanbok_login_next'), null);
    assert.equal(consumeNext(), '/phrases/saranghae?v=1');
    await flush();
    assert.equal(consumeNext(), null);
});

test('rememberNext keeps a fixed return path for speak and compose', () => {
    install('/speak', '?from=picker');
    rememberNext('/speak');
    assert.equal(consumeNext(), '/speak');
    install('/compose');
    rememberNext('/compose');
    assert.equal(consumeNext(), '/compose');
});

test('unsafe paths are not stored or returned', async () => {
    install('/phrases/saranghae');
    rememberNext('/phrases/saranghae');
    for (const bad of ['//evil.com', '/\\evil.com', '/%2F%2Fevil.com', '/%5Cevil.com', 'https://evil.com', '', 'javascript:alert(1)']) {
        rememberNext(bad);
        assert.equal(window.sessionStorage.getItem('hanbok_login_next'), '/phrases/saranghae', bad);
    }
    window.sessionStorage.setItem('hanbok_login_next', '//evil.com');
    assert.equal(consumeNext(), null);
    await flush();
    assert.equal(isSafeNextPath('/speak?from=picker'), true);
    assert.equal(isSafeNextPath('/how-to-say/good-afternoon'), true);
    assert.equal(isSafeNextPath('//evil.com'), false);
    assert.equal(isSafeNextPath('/\\evil.com'), false);
});

test('explicit ?next= wins over sessionStorage, then the stash is cleared', async () => {
    install('/pricing');
    rememberNext('/phrases/yeobo');
    assert.equal(loginReturnPath('?signup&next=%2Fspeak'), '/speak');
    assert.equal(window.sessionStorage.getItem('hanbok_login_next'), null);
    await flush();

    rememberNext('/phrases/yeobo');
    assert.equal(loginReturnPath('?next=//evil.com'), '/phrases/yeobo');
    await flush();

    rememberNext('/compose');
    assert.equal(loginReturnPath('?signup'), '/compose');
    await flush();

    assert.equal(loginReturnPath(''), null);
    assert.equal(loginReturnPath('?next='), null);
});

test('rememberNext and consumeNext do nothing without a window', () => {
    const saved = globalThis.window;
    delete globalThis.window;
    rememberNext('/speak');
    assert.equal(consumeNext(), null);
    assert.equal(loginReturnPath('?next=/speak'), '/speak');
    globalThis.window = saved;
});
