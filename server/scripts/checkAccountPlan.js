// Read-only: which plan a Hanbok account has, and the Stripe subscription it
// is linked to. Plans attach to the Hanbok account that started checkout
// (client_reference_id), whatever email was typed at Stripe.
//   docker compose exec -T api node scripts/checkAccountPlan.js someone@example.com
// or piped from GitHub: curl -fsSL <raw url> | docker compose exec -T api node - someone@example.com
require('dotenv').config();
const { MongoClient } = require('mongodb');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

const PLAN = ['Free', 'Basic', 'Plus'];
const day = (t) => (t ? new Date(t * 1000).toISOString().slice(0, 10) : '?');

(async () => {
  const email = String(process.argv[process.argv.length - 1] || '').trim().toLowerCase();
  if (!email.includes('@')) throw new Error('Give the account email as the last argument');
  const url = process.env.MONGODB_URI || `mongodb://${process.env.MONGODB_USER}:${encodeURIComponent(process.env.MONGODB_PASSWORD || '')}@${process.env.MONGODB_HOST}:${process.env.MONGODB_PORT}/?authSource=admin`;
  const client = await MongoClient.connect(url);
  try {
    const db = client.db(String(process.env.MONGODB_DB || '').split('?')[0]);
    const user = await db.collection('users').findOne({ email }, { projection: { _id: 0, userId: 1, tier: 1, subscription: 1, lifetime: 1 } });
    if (!user) { console.log('No Hanbok account with that email.'); return; }
    console.log(`Hanbok account ${user.userId}: ${PLAN[user.tier] || user.tier}${user.lifetime?.purchasedAt ? ' (lifetime)' : ''}; our record says subscription ${user.subscription?.status || 'none'}`);

    const id = user.subscription?.stripeSubscriptionId;
    if (!id) { console.log('No Stripe subscription linked to this account.'); }
    else {
      try {
        const s = await stripe.subscriptions.retrieve(id, { expand: ['customer'] });
        const item = s.items.data[0];
        const sameEmail = (s.customer?.email || '').toLowerCase() === email;
        console.log(`Linked subscription: ${s.status}${s.cancel_at_period_end ? ' (set to cancel)' : ''}, $${(item.price.unit_amount / 100).toFixed(2)} a ${item.price.recurring?.interval}, paid through ${day(s.current_period_end || item.current_period_end)}; Stripe customer email ${sameEmail ? 'is this same email' : 'is a different email'}`);
      } catch (e) {
        console.log(`Linked subscription could not be read (${e.code || e.message}).`);
      }
    }

    // Live subscriptions bought while signed in to this account, linked or not
    const others = [];
    for await (const session of stripe.checkout.sessions.list({ status: 'complete', limit: 100 })) {
      if (String(session.client_reference_id) !== String(user.userId) || !session.subscription) continue;
      const subId = typeof session.subscription === 'string' ? session.subscription : session.subscription.id;
      if (subId === id) continue;
      try {
        const s = await stripe.subscriptions.retrieve(subId);
        others.push(`${s.status}${s.cancel_at_period_end ? ' (set to cancel)' : ''} $${(s.items.data[0].price.unit_amount / 100).toFixed(2)} a ${s.items.data[0].price.recurring?.interval}`);
      } catch { /* deleted */ }
    }
    console.log(others.length ? `Other subscriptions bought from this account, not linked: ${others.join(' | ')}` : 'No other subscriptions were bought from this account.');
  } finally {
    await client.close();
  }
})().catch((e) => { console.error('FAIL:', e.message); process.exit(1); });
