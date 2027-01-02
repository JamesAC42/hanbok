const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { CLOUDFLARE_RANGES, clientIp, clientKey, limitKeyFor, visitorIdentifier } = require('../utils/clientIp');

const req = (xff, remote = '127.0.0.1') => ({
    headers: xff ? { 'x-forwarded-for': xff } : {},
    socket: { remoteAddress: remote },
});
const EDGE = '172.68.10.20'; // a Cloudflare server

test('direct to our server: the address nginx added is the visitor', () => {
    assert.equal(clientIp(req('203.0.113.9')), '203.0.113.9');
    assert.equal(clientIp(req('203.0.113.9, 127.0.0.1')), '203.0.113.9');
    // Entries on the left come from the caller and are ignored.
    assert.equal(clientIp(req('1.2.3.4, 198.51.100.7, ::ffff:127.0.0.1')), '198.51.100.7');
    assert.equal(clientIp(req('2001:db8::1')), '2001:db8::1');
    assert.equal(clientIp(req(null, '198.51.100.8')), '198.51.100.8');
    assert.equal(clientIp(req(null, '::ffff:198.51.100.8')), '198.51.100.8');
    assert.equal(clientIp(req(null, '10.0.0.5')), null);
    assert.equal(clientIp(req('unknown, nonsense')), null);
});

test('through Cloudflare: the visitor, not the Cloudflare server', () => {
    assert.equal(clientIp(req(`203.0.113.9, ${EDGE}`)), '203.0.113.9');
    assert.equal(clientIp(req(`203.0.113.9, ${EDGE}, 127.0.0.1`)), '203.0.113.9');
    assert.equal(clientIp(req(`2001:db8:1:2::5, ${EDGE}`)), '2001:db8:1:2::5');
    assert.equal(clientIp(req('203.0.113.9, 2606:4700::1234')), '203.0.113.9');
    // Made-up entries on the left still don't count.
    assert.equal(clientIp(req(`1.2.3.4, 203.0.113.9, ${EDGE}`)), '203.0.113.9');
    // When nginx already swapped the Cloudflare server for the visitor (real_ip_header).
    assert.equal(clientIp(req('203.0.113.9, 203.0.113.9')), '203.0.113.9');
});

test('only one Cloudflare hop is skipped', () => {
    // A visitor whose own address is Cloudflare's (a Worker) is still that address.
    assert.equal(clientIp(req(`1.2.3.4, 2a06:98c0:3600::103, ${EDGE}`)), '2a06:98c0:3600::103');
    assert.equal(clientIp(req(EDGE)), EDGE);
});

test('IPv6 visitors are limited by their /64 block', () => {
    assert.equal(limitKeyFor('2001:db8:1:2:aaaa:bbbb:cccc:1'), '2001:db8:1:2::/64');
    assert.equal(limitKeyFor('2001:DB8:1:2::9'), '2001:db8:1:2::/64');
    assert.equal(limitKeyFor('2001:0db8:0001:0002::9'), '2001:db8:1:2::/64');
    assert.equal(limitKeyFor('2001:db8::1'), '2001:db8:0:0::/64');
    assert.equal(limitKeyFor('64:ff9b::1.2.3.4'), '64:ff9b:0:0::/64');
    assert.equal(limitKeyFor('203.0.113.9'), '203.0.113.9');
    assert.notEqual(limitKeyFor('2001:db8:1:3::9'), limitKeyFor('2001:db8:1:2::9'));
    assert.equal(clientKey(req(`2001:db8:1:2::5, ${EDGE}`)), '2001:db8:1:2::/64');
    assert.equal(clientKey(req(null)), null);
});

test('an IPv4 visitor keeps the same free-breakdown record across the switch', () => {
    const before = visitorIdentifier(req('203.0.113.9'));
    const after = visitorIdentifier(req(`203.0.113.9, ${EDGE}`));
    assert.equal(before, '203.0.113.9'); // what rate_limits has stored all along
    assert.equal(after, before);
    assert.equal(visitorIdentifier(req(null, '127.0.0.1')), '127.0.0.1');
});

test('the firewall script uses the same Cloudflare IPv4 ranges', () => {
    const script = fs.readFileSync(path.join(__dirname, '../../deploy/cloudflare.sh'), 'utf8');
    const ranges = (script.match(/^RANGES="([^"]+)"/m)?.[1] || '').split(/\s+/).filter(Boolean);
    assert.deepEqual(ranges.sort(), CLOUDFLARE_RANGES.filter((r) => !r.includes(':')).sort());
});
