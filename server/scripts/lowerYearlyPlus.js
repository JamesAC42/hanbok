// Moves yearly Plus subscribers on the old $99 price to the new $69.99 price
// at their next renewal (James approved 2026-12-22). Nothing is charged or
// refunded now: the price changes with proration_behavior 'none', so today's
// paid year stays as it is and the next yearly invoice is $69.99. Plans set to
// cancel are left alone unless that person said yes (--keep, below).
//
//   Dry run, changes nothing (default):
//     docker compose exec -T api node scripts/lowerYearlyPlus.js
//   Show emails too, in your terminal only, to send the notes:
//     ... lowerYearlyPlus.js --list
//   Lower the renewing ones:
//     ... lowerYearlyPlus.js --apply
//   Someone set to cancel said yes: lower theirs and keep it renewing:
//     ... lowerYearlyPlus.js --keep sub_XXXX
// Piped from GitHub: curl -fsSL <raw url> | docker compose exec -T api node - [args]
require('dotenv').config();
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

const OLD_YEARLY_PLUS = 'price_1RjhBODv6kE7GatajkAfu5cB';
const NEW_LOOKUP = 'hanbok_plus_yearly_6999';
const args = process.argv.slice(2);
const apply = args.includes('--apply');
const list = args.includes('--list');
const keepId = args.includes('--keep') ? args[args.indexOf('--keep') + 1] : null;
const day = (t) => (t ? new Date(t * 1000).toISOString().slice(0, 10) : '?');

(async () => {
  const found = await stripe.prices.list({ lookup_keys: [NEW_LOOKUP], active: true, limit: 1 });
  const newPrice = found.data[0];
  if (!newPrice || newPrice.unit_amount !== 6999 || newPrice.recurring?.interval !== 'year') throw new Error('The $69.99 yearly Plus price was not found');

  const old = [];
  for await (const sub of stripe.subscriptions.list({ status: 'all', price: OLD_YEARLY_PLUS, limit: 100, expand: ['data.customer'] })) {
    if (['active', 'trialing', 'past_due'].includes(sub.status)) old.push(sub);
  }
  const renewing = old.filter((s) => !s.cancel_at_period_end);
  const cancelling = old.filter((s) => s.cancel_at_period_end);
  const end = (s) => s.current_period_end || s.items.data[0].current_period_end;
  const who = (s) => (list ? ` ${s.customer?.email || s.customer?.id}` : '');

  console.log(`Yearly Plus at $99: ${renewing.length} renewing, ${cancelling.length} set to cancel. New price: ${newPrice.id} ($69.99 a year)`);
  for (const s of renewing) console.log(`  renews ${day(end(s))}  ${s.id}${who(s)}`);
  for (const s of cancelling) console.log(`  CANCELLING, ends ${day(end(s))}  ${s.id}${who(s)}  (left alone unless they say yes: --keep ${s.id})`);

  const lower = async (s, extra = {}) => {
    const item = s.items.data[0];
    const updated = await stripe.subscriptions.update(s.id, {
      items: [{ id: item.id, price: newPrice.id }],
      proration_behavior: 'none',
      metadata: { ...(s.metadata || {}), loweredFrom: OLD_YEARLY_PLUS, loweredAt: new Date().toISOString() },
      ...extra,
    });
    console.log(`  done ${s.id}: next renewal ${day(end(updated))} at $${(updated.items.data[0].price.unit_amount / 100).toFixed(2)}${updated.cancel_at_period_end ? ' (still set to cancel)' : ''}`);
  };

  if (keepId) {
    const s = cancelling.find((x) => x.id === keepId) || renewing.find((x) => x.id === keepId);
    if (!s) throw new Error(`${keepId} is not a live $99 yearly Plus subscription`);
    await lower(s, { cancel_at_period_end: false });
    return;
  }
  if (!apply) { console.log('Dry run: nothing changed. Add --apply to lower the renewing ones.'); return; }
  for (const s of renewing) await lower(s);
})().catch((e) => { console.error('FAIL:', e.message); process.exit(1); });
