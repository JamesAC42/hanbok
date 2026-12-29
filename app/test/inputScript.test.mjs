import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inputScript, lengthBucket, willSayIt } from '../src/lib/inputScript.js';

test('names the main writing system', () => {
    assert.equal(inputScript('I love you'), 'latin');
    assert.equal(inputScript('saranghae'), 'latin');
    assert.equal(inputScript('사랑해'), 'hangul');
    assert.equal(inputScript('ㅋㅋㅋ 진짜 웃겨'), 'hangul');
    assert.equal(inputScript('BTS 진짜 최고야'), 'mixed');
    assert.equal(inputScript('ありがとう'), 'kana');
    assert.equal(inputScript('私は学校に行きます'), 'kana');
    assert.equal(inputScript('东京'), 'han');
    assert.equal(inputScript('Привет'), 'cyrillic');
    assert.equal(inputScript('Xin chào'), 'latin');
    assert.equal(inputScript('123 !!'), 'none');
    assert.equal(inputScript(''), 'none');
});

test('buckets length', () => {
    assert.equal(lengthBucket('네'), 'short');
    assert.equal(lengthBucket('저는 한국어를 공부하는 것을 좋아해요'), 'medium');
    assert.equal(lengthBucket('저는 한국어를 공부하는 것을 좋아하지만 너무 어려워서 가끔 포기하고 싶어요. 그래도 계속 할 거예요.'), 'long');
});

test('Latin letters become the learned language only where it has its own script', () => {
    assert.equal(willSayIt('ko', 'I love you'), true);
    assert.equal(willSayIt('ko', 'saranghae'), true);
    assert.equal(willSayIt('ja', 'arigatou'), true);
    assert.equal(willSayIt('ko', '사랑해'), false);
    assert.equal(willSayIt('ko', 'BTS 진짜 최고야'), false);
    assert.equal(willSayIt('ko', 'ありがとう'), false);
    assert.equal(willSayIt('vi', 'hello'), false);
    assert.equal(willSayIt('ko', '123'), false);
});
