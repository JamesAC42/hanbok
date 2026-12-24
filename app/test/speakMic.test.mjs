import test from 'node:test';
import assert from 'node:assert';
import { micErrorKind } from '../src/lib/speakClient.js';

test('micErrorKind sorts microphone failures across browsers', () => {
    const kind = (name) => micErrorKind(Object.assign(new Error('x'), { name }));
    assert.strictEqual(kind('NotAllowedError'), 'denied');
    assert.strictEqual(kind('PermissionDeniedError'), 'denied');
    assert.strictEqual(kind('NotFoundError'), 'none');
    assert.strictEqual(kind('DevicesNotFoundError'), 'none');
    assert.strictEqual(kind('NotReadableError'), 'busy');
    assert.strictEqual(kind('TrackStartError'), 'busy');
    assert.strictEqual(kind('NoMediaDevices'), 'unsupported');
    assert.strictEqual(kind('Error'), null, 'a server error is not a mic problem');
    assert.strictEqual(micErrorKind(undefined), null);
});
