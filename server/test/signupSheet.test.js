const test = require('node:test');
const assert = require('node:assert');
const { signupSheetFields } = require('../utils/signupSheet');

test('no field while the split is off', () => {
    assert.deepStrictEqual(signupSheetFields({}), {});
    assert.deepStrictEqual(signupSheetFields({ SIGNUP_SHEET_TEST: 'false' }), {});
});

test('on: half on, half off', () => {
    const env = { SIGNUP_SHEET_TEST: 'true' };
    assert.deepStrictEqual(signupSheetFields(env, () => 0.2), { signupSheet: 'on' });
    assert.deepStrictEqual(signupSheetFields(env, () => 0.7), { signupSheet: 'off' });
});
