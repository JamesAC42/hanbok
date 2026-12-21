// Read-only: how many people pay for two or more live subscriptions at once
// (checkout used to allow a second one, see utils/planSwitch).
//   docker compose exec -T api node scripts/countDuplicateSubscriptions.js
// Prints counts only. Add --list to also print the emails, to your terminal only.
require('dotenv').config();
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

const LIVE = new Set(['active', 'trialing', 'past_due']);

(async () => {
  const byPerson = new Map();
  for await (const sub of stripe.subscriptions.list({ status: 'all', limit: 100, expand: ['data.customer'] })) {
    if (!LIVE.has(sub.status)) continue;
    const c = sub.customer;
    const key = (c && typeof c === 'object' && c.email ? c.email.toLowerCase() : null) || (typeof c === 'string' ? c : c?.id) || sub.id;
    const row = byPerson.get(key) || [];
    row.push(`${sub.status}${sub.cancel_at_period_end ? ' (cancelling)' : ''} ${sub.items.data[0]?.price?.recurring?.interval || ''} $${((sub.items.data[0]?.price?.unit_amount || 0) / 100).toFixed(2)}`);
    byPerson.set(key, row);
  }
  const dupes = [...byPerson.entries()].filter(([, subs]) => subs.length > 1);
  console.log(`Live subscriptions: ${[...byPerson.values()].reduce((n, s) => n + s.length, 0)} across ${byPerson.size} people`);
  console.log(`People with 2+ live subscriptions: ${dupes.length} (extra subscriptions: ${dupes.reduce((n, [, s]) => n + s.length - 1, 0)})`);
  if (process.argv.includes('--list')) for (const [who, subs] of dupes) console.log(`  ${who}: ${subs.join(' | ')}`);
})().catch((e) => { console.error('FAIL:', e.message); process.exit(1); });
