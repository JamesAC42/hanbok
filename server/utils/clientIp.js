const net = require('node:net');

// Who is calling? Every per-visitor limit (free breakdowns, sign-in attempts,
// the tutor's free question) asks this file, so they all agree.
//
// The API sits behind nginx, and nginx may sit behind Cloudflare. Each proxy
// adds the address that connected to it to the END of X-Forwarded-For:
//
//   direct:              visitor
//   through Cloudflare:  visitor, cloudflare-edge
//   (local hops such as the Next.js /api rewrite add private addresses)
//
// Anything further left was sent by the caller and can be made up, so we read
// from the right: skip our own private hops, skip one Cloudflare edge if it is
// there, and take the next address. This gives the same answer before, during
// and after a DNS change that puts the site behind Cloudflare.

// Cloudflare's published ranges: https://www.cloudflare.com/ips/
// (or GET https://api.cloudflare.com/client/v4/ips). Checked 2027-01-02.
// deploy/cloudflare.sh holds the same list for the firewall; a test
// (test/clientIp.test.js) keeps the two equal.
const CLOUDFLARE_RANGES = [
    '173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22',
    '141.101.64.0/18', '108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20',
    '197.234.240.0/22', '198.41.128.0/17', '162.158.0.0/15', '104.16.0.0/13',
    '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22',
    '2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32',
    '2405:8100::/32', '2a06:98c0::/29', '2c0f:f248::/32',
];

const family = (ip) => (net.isIPv6(ip) ? 'ipv6' : 'ipv4');

const blockList = (ranges) => {
    const list = new net.BlockList();
    for (const range of ranges) {
        const [base, bits] = range.split('/');
        list.addSubnet(base, Number(bits), family(base));
    }
    return list;
};

const cloudflare = blockList(CLOUDFLARE_RANGES);
const privateRanges = blockList([
    '0.0.0.0/8', '10.0.0.0/8', '100.64.0.0/10', '127.0.0.0/8', '169.254.0.0/16',
    '172.16.0.0/12', '192.168.0.0/16',
    '::/127', 'fc00::/7', 'fe80::/10', // ::/127 is :: and ::1
]);

// '::ffff:1.2.3.4' (IPv4 seen through an IPv6 socket) -> '1.2.3.4'.
// Returns null for anything that isn't an address.
const cleanIp = (value) => {
    const ip = String(value || '').trim().replace(/^::ffff:(?=\d+\.)/i, '');
    return net.isIP(ip) ? ip : null;
};

const isCloudflare = (ip) => cloudflare.check(ip, family(ip));
const isPrivate = (ip) => privateRanges.check(ip, family(ip));

// The visitor's public address, or null when none is visible (local dev, or a
// proxy that doesn't forward one), so callers never lump every visitor into
// one bucket.
const clientIp = (req) => {
    const header = req.headers?.['x-forwarded-for'];
    const hops = (Array.isArray(header) ? header.join(',') : header || '')
        .split(',')
        .map(cleanIp)
        .filter((ip) => ip && !isPrivate(ip));
    const last = hops.pop();
    if (last) {
        // Only one Cloudflare hop is ours to skip: the address it reports is
        // the visitor, even if that is another Cloudflare address (a Worker).
        return isCloudflare(last) && hops.length ? hops.pop() : last;
    }
    const remote = cleanIp(req.socket?.remoteAddress);
    return remote && !isPrivate(remote) ? remote : null;
};

// One home or phone gets a whole /64 block of IPv6 addresses and rotates
// through them, so limits count the block: '2001:db8:1:2:aaaa::1' and
// '2001:db8:1:2:bbbb::9' are both '2001:db8:1:2::/64'. IPv4 stays as it is.
const limitKeyFor = (ip) => {
    if (!net.isIPv6(ip)) return ip;
    const [head, tail] = ip.toLowerCase().split('%')[0].split('::');
    const left = head ? head.split(':') : [];
    const right = tail ? tail.split(':') : [];
    // A dotted IPv4 ending (64:ff9b::1.2.3.4) fills two groups.
    const size = (groups) => groups.reduce((n, g) => n + (g.includes('.') ? 2 : 1), 0);
    const gap = tail === undefined ? 0 : 8 - size(left) - size(right);
    const groups = [...left, ...Array(Math.max(0, gap)).fill('0'), ...right];
    return `${groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(':')}::/64`;
};

// What per-visitor limits count by, or null when no public address is visible.
const clientKey = (req) => {
    const ip = clientIp(req);
    return ip ? limitKeyFor(ip) : null;
};

// The identifier for signed-out visitors in rate_limits. Falls back to the
// socket address so local dev still has one.
const visitorIdentifier = (req) => clientKey(req) || req.socket?.remoteAddress || 'unknown';

module.exports = { CLOUDFLARE_RANGES, clientIp, clientKey, limitKeyFor, visitorIdentifier };
