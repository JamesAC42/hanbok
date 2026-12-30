import test from 'node:test';
import assert from 'node:assert/strict';

const fresh = () => import(`../src/lib/cameFrom.js?${Math.random()}`);
const load = (referrer, search = '') => {
    globalThis.window = { location: { search, hostname: 'hanbokstudy.com' } };
    globalThis.document = { referrer };
};

test('a click inside the site gives the page before, without ids', async () => {
    load('https://www.google.com/');
    const { rememberPage, cameFrom } = await fresh();
    rememberPage('/phrases/yeobo');
    rememberPage('/sentence/Zi4LD4tkfdru');
    assert.equal(cameFrom('/pricing'), '/sentence');
    rememberPage('/pricing');
    assert.equal(cameFrom('/pricing'), '/sentence');
});

test('the front page is /', async () => {
    load('');
    const { rememberPage, cameFrom } = await fresh();
    rememberPage('/');
    assert.equal(cameFrom('/pricing'), '/');
});

test('a full page load reads the referrer', async () => {
    const { rememberPage, cameFrom } = await fresh();
    rememberPage('/pricing');
    load('https://hanbokstudy.com/lyrics/some-song');
    assert.equal(cameFrom('/pricing'), '/lyrics');
    load('https://hanbokstudy.com/pricing');
    assert.equal(cameFrom('/pricing'), 'reload');
    load('https://www.google.com/');
    assert.equal(cameFrom('/pricing'), 'google');
    load('');
    assert.equal(cameFrom('/pricing'), 'direct');
});
