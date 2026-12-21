// Groups live subscriptions by person, to find anyone paying twice. One person
// can sit on several Stripe customers (each checkout could make a new one, with
// whatever email they typed), so subscriptions are joined when they share a
// customer, a customer email, or a Hanbok account (the checkout's
// client_reference_id). Counts only leave this module's callers for the outbox.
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

const duplicateSubscriptions = (live, userIdBySubscription) => {
    const counts = groupByPerson(live, userIdBySubscription).map((g) => g.length).filter((n) => n > 1);
    return { people: counts.length, extra: counts.reduce((sum, n) => sum + n - 1, 0) };
};

module.exports = { groupByPerson, duplicateSubscriptions };
