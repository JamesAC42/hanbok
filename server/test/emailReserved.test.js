const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createTransporter, isReservedAddress, onlyReservedRecipients } = require('../utils/emailService');

test('reserved test domains are recognised', () => {
    for (const a of ['signup-smoke+1@example.com', 'x@mail.example.org', 'a@b.test', 'a@x.invalid', 'a@foo.example', 'A@EXAMPLE.NET']) {
        assert.equal(isReservedAddress(a), true, a);
    }
    for (const a of ['james@gmail.com', 'a@example.co', 'a@notexample.com', 'a@examples.com', 'a@test.com', 'a@hanbokstudy.com']) {
        assert.equal(isReservedAddress(a), false, a);
    }
});

test('a mail is skipped only when every recipient is reserved', () => {
    assert.equal(onlyReservedRecipients({ to: 'smoke@example.com' }), true);
    assert.equal(onlyReservedRecipients({ to: '"Smoke" <smoke@example.com>' }), true);
    assert.equal(onlyReservedRecipients({ to: ['a@example.com', { address: 'b@x.test' }] }), true);
    assert.equal(onlyReservedRecipients({ to: 'a@example.com, real@gmail.com' }), false);
    assert.equal(onlyReservedRecipients({ to: '' }), false);
    assert.equal(onlyReservedRecipients({}), false);
});

test('sendMail to a reserved domain resolves without connecting', async () => {
    const transporter = createTransporter();
    const info = await transporter.sendMail({ from: 'a@hanbokstudy.com', to: 'signup-smoke@example.com', subject: 's', text: 't' });
    assert.equal(info.skipped, true);
    await new Promise((resolve, reject) => {
        transporter.sendMail({ to: 'x@example.com', subject: 's', text: 't' }, (err, cbInfo) => {
            if (err) return reject(err);
            assert.equal(cbInfo.skipped, true);
            resolve();
        });
    });
});
