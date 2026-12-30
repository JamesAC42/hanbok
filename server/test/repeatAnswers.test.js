// A breakdown asked for again after a dropped connection gets the first answer.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { answerRepeats } = require('../lib/repeatAnswers');
const { createAnalysisStream } = require('../lib/analysisStream');

const ID = '0b9f2c1e-8a44-4a0e-9d0b-5b7f7c1d2e3f';
const call = (handler, { attempt, userId } = {}) => {
    const out = { status: 200, lines: [] };
    const res = {
        statusCode: 200, locals: {},
        status(code) { this.statusCode = code; return this; },
        json(body) { out.status = this.statusCode; out.body = body; return this; },
        setHeader() {}, flushHeaders() {},
        write(line) { out.lines.push(JSON.parse(line)); }, end() {},
    };
    const done = handler({ body: { text: '안녕', attempt }, session: userId ? { user: { userId } } : {} }, res);
    return { out, done };
};
const later = () => { let go; const wait = new Promise((r) => { go = r; }); return { wait, go }; };

test('a repeat waits for the first request and gets its answer, without running again', async () => {
    let runs = 0;
    const { wait, go } = later();
    const handler = answerRepeats(async (req, res) => { runs++; await wait; res.status(200).json({ sentenceId: 7 }); });
    const a = call(handler, { attempt: ID });
    const b = call(handler, { attempt: ID });
    await new Promise((r) => setImmediate(r));
    assert.equal(b.out.body, undefined);
    go();
    await Promise.all([a.done, b.done]);
    const c = call(handler, { attempt: ID });
    await c.done;
    assert.equal(runs, 1);
    for (const { out } of [a, b, c]) assert.deepEqual([out.status, out.body], [200, { sentenceId: 7 }]);
});

test('a repeat of a streamed breakdown gets its last line as plain JSON', async () => {
    const attempt = `${ID}-stream`;
    const handler = answerRepeats(async (req, res) => {
        const stream = createAnalysisStream(res);
        stream.onText('{"isValid":true,"analysis":{"sentence":{"original":"안녕","translation":"Hi"}');
        stream.send({ sentenceId: 8 });
    });
    const first = call(handler, { attempt });
    await first.done;
    assert.equal(first.out.lines.at(-1).type, 'done');
    const again = call(handler, { attempt });
    await again.done;
    assert.deepEqual(again.out.body, { sentenceId: 8 });
    assert.equal(again.out.lines.length, 0);
});

test('another id, another person or no id runs as usual', async () => {
    let runs = 0;
    const handler = answerRepeats(async (req, res) => { runs++; res.json({ runs }); });
    const attempt = `${ID}-people`;
    await call(handler, { attempt, userId: 1 }).done;
    await call(handler, { attempt, userId: 2 }).done;
    await call(handler, { attempt }).done;
    for (const id of [undefined, 'short', { $ne: 1 }, 'x'.repeat(65)]) {
        await call(handler, { attempt: id }).done;
        await call(handler, { attempt: id }).done;
    }
    assert.equal(runs, 11);
});

test('a crash or a very slow first request does not leave the repeat hanging', async () => {
    const crash = answerRepeats(async () => { throw new Error('boom'); });
    await assert.rejects(call(crash, { attempt: `${ID}-crash` }).done, /boom/);
    const afterCrash = call(crash, { attempt: `${ID}-crash` });
    await afterCrash.done;
    assert.equal(afterCrash.out.status, 504);
    assert.equal(afterCrash.out.body.message.isValid, false);

    const slow = answerRepeats(() => new Promise(() => {}), { waitMs: 5 });
    call(slow, { attempt: `${ID}-slow` });
    const again = call(slow, { attempt: `${ID}-slow` });
    await again.done;
    assert.equal(again.out.status, 504);
});

test('answers are forgotten after ten minutes', async () => {
    let t = 0, runs = 0;
    const handler = answerRepeats(async (req, res) => { runs++; res.json({}); }, { now: () => t });
    await call(handler, { attempt: `${ID}-old-1` }).done;
    t = Date.now() + 11 * 60 * 1000;
    await call(handler, { attempt: `${ID}-old-2` }).done;
    await call(handler, { attempt: `${ID}-old-1` }).done;
    assert.equal(runs, 3);
});
