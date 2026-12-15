import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineAt, timeOfLine, canFollow } from '../src/lib/lyricSyncTime.js';

const synced = { lines: [[1, 12.3], [2, 15.8], [3, 19.05], [5, 26.1]], offset: 0 };

test('lights the line being sung and keeps it lit until the next one', () => {
    assert.equal(lineAt(synced, 5), null);
    assert.equal(lineAt(synced, 12.3), 1);
    assert.equal(lineAt(synced, 15.0), 1);
    assert.equal(lineAt(synced, 16), 2);
    assert.equal(lineAt(synced, 25), 3); // line 4 has no time, so 3 stays lit
    assert.equal(lineAt(synced, 300), 5);
    assert.equal(lineAt(synced, null), null);
    assert.equal(lineAt({}, 10), null);
});

test('the admin offset and the visitor nudge move every line', () => {
    assert.equal(lineAt({ ...synced, offset: 4 }, 16), null);
    assert.equal(lineAt({ ...synced, offset: 4 }, 17), 1);
    assert.equal(lineAt(synced, 16, 1), 1);
    assert.equal(lineAt(synced, 15, -1), 2);
});

test('finds where a line starts in the video', () => {
    assert.equal(timeOfLine(synced, 2), 15.8);
    assert.equal(timeOfLine({ ...synced, offset: 2 }, 2, 0.5), 18.3);
    assert.equal(timeOfLine(synced, 4), null);
    assert.equal(timeOfLine({ lines: [[1, 0.2]], offset: -3 }, 1), 0);
});

test('needs a few timed lines', () => {
    assert.equal(canFollow(synced), true);
    assert.equal(canFollow({ lines: [[1, 2]] }), false);
    assert.equal(canFollow(null), false);
});
