// Read-only: how many people pay for two or more live subscriptions at once
// (checkout used to allow a second one, see utils/planSwitch). Subscriptions
// are joined when they share a Stripe customer, an email, or a Hanbok account.
// Also lists yearly plans by the price they renew at.
//   docker compose exec -T api node scripts/countDuplicateSubscriptions.js
// or, before it ships, piped from GitHub: curl -fsSL <raw url> | docker compose exec -T api node -
// Prints counts only. Add --list to also print emails, to your terminal only.
require('dotenv').config();
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
// Same grouping as utils/duplicateSubscriptions.js, copied so the script also
// runs piped in (node -) on a server that doesn't have that file yet.
const customerIdOf = (sub) => (typeof sub.customer === 'string' ? sub.customer : sub.customer?.id) || null;
const emailOf = (sub) => (sub.customer && typeof sub.customer === 'object' && sub.customer.email ? sub.customer.email.toLowerCase() : null);

// userIdBySubscription: Map of subscription id -> Hanbok userId, when known.
const groupByPerson = (subs, userIdBySubscription = new Map()) => {
    const parent = new Map();
    const find = (k) => { while (parent.get(k) !== k) { parent.set(k, parent.get(parent.get(k))); k = parent.get(k); } return k; };
    const add = (k) => { if (!parent.has(k)) parent.set(k, k); };
    const join = (a, b) => { add(a); add(b); const ra = find(a); const rb = find(b); if (ra !== rb) parent.set(ra, rb); };
    for (const sub of subs) {
        const own = `s:${sub.id}`;
        add(own);
        const customer = customerIdOf(sub);
        const email = emailOf(sub);
        const userId = userIdBySubscription.get(sub.id);
        if (customer) join(own, `c:${customer}`);
        if (email) join(own, `e:${email}`);
        if (userId !== undefined && userId !== null) join(own, `u:${userId}`);
    }
    const groups = new Map();
    for (const sub of subs) {
        const root = find(`s:${sub.id}`);
        groups.set(root, [...(groups.get(root) || []), sub]);
    }
    return [...groups.values()];
};


const LIVE = new Set(['active', 'trialing', 'past_due']);
const dollars = (cents) => `$${((cents || 0) / 100).toFixed(2)}`;

(async () => {
  const live = [];
  for await (const sub of stripe.subscriptions.list({ status: 'all', limit: 100, expand: ['data.customer'] })) {
    if (LIVE.has(sub.status)) live.push(sub);
  }
  // Which Hanbok account bought each subscription
  const userIdBySubscription = new Map();
  for await (const session of stripe.checkout.sessions.list({ status: 'complete', limit: 100 })) {
    const subId = typeof session.subscription === 'string' ? session.subscription : session.subscription?.id;
    if (subId && session.client_reference_id) userIdBySubscription.set(subId, session.client_reference_id);
  }
  const groups = groupByPerson(live, userIdBySubscription);
  const dupes = groups.filter((g) => g.length > 1);
  console.log(`Live subscriptions: ${live.length}, people: ${groups.length}`);
  console.log(`People with 2+ live subscriptions: ${dupes.length} (extra subscriptions: ${dupes.reduce((n, g) => n + g.length - 1, 0)})`);

  const yearly = new Map();
  for (const sub of live) {
    const price = sub.items.data[0]?.price;
    if (price?.recurring?.interval !== 'year') continue;
    const key = `${dollars(price.unit_amount)} a year${sub.cancel_at_period_end ? ' (set to cancel)' : ''}`;
    yearly.set(key, (yearly.get(key) || 0) + 1);
  }
  console.log('Yearly plans by renewal price:', [...yearly.entries()].map(([k, n]) => `${n} at ${k}`).join(', ') || 'none');

  if (process.argv.includes('--list')) {
    for (const g of dupes) {
      console.log(`  ${g.map((s) => `${s.customer?.email || s.customer?.id || s.customer} ${s.status}${s.cancel_at_period_end ? ' (cancelling)' : ''} ${dollars(s.items.data[0]?.price?.unit_amount)}/${s.items.data[0]?.price?.recurring?.interval}`).join(' | ')}`);
    }
  }
})().catch((e) => { console.error('FAIL:', e.message); process.exit(1); });
