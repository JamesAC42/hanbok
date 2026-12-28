const { test } = require('node:test');
const assert = require('node:assert/strict');
const { redisClientOptions, bullRedis } = require('../lib/redisConfig');

test('without REDIS_URL, Redis is local with REDIS_PW as before', () => {
    assert.deepEqual(bullRedis({ REDIS_PW: 'pw' }), { password: 'pw' });
    const opts = redisClientOptions({ REDIS_PW: 'pw' });
    assert.equal(opts.url, undefined);
    assert.equal(opts.password, 'pw');
});

test('a managed rediss:// URL keeps TLS for Bull and node-redis', () => {
    const url = 'rediss://default:s%40cret@db-valkey.example.com:25061/0';
    assert.equal(redisClientOptions({ REDIS_URL: url }).url, url);
    assert.deepEqual(bullRedis({ REDIS_URL: url }), {
        host: 'db-valkey.example.com', port: 25061, username: 'default', password: 's@cret', db: 0, tls: {},
    });
});

test('the Redis client never stops reconnecting, waiting at most 3 seconds between tries', () => {
    const { reconnectStrategy } = require('../lib/redisConfig');
    for (const retries of [0, 1, 5, 10, 11, 50, 1000, 100000]) {
        const wait = reconnectStrategy(retries);
        assert.equal(typeof wait, 'number', `retry ${retries} must wait, not give up`);
        assert.ok(wait > 0 && wait <= 3000, `retry ${retries} waits ${wait}ms`);
    }
    assert.equal(redisClientOptions({}).socket.reconnectStrategy, reconnectStrategy);
});
