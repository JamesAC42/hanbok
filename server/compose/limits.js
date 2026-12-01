// Graded answers per plan. Grading uses a frontier reasoning model, so every
// plan has a cap; free gets enough to feel it, Plus effectively never hits it.
const DAY_MS = 24 * 60 * 60 * 1000;
const num = (v, d) => (v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Number(v) : d);

const PLANS = {
    0: { checks: num(process.env.COMPOSE_FREE_CHECKS, 5), windowDays: 7 },
    1: { checks: num(process.env.COMPOSE_BASIC_CHECKS, 100), windowDays: 30 },
    2: { checks: num(process.env.COMPOSE_PLUS_CHECKS, 1000), windowDays: 30 },
};
// Prompt sets cost a model call too; this only stops runaway loops.
const SETS_PER_DAY = num(process.env.COMPOSE_SETS_PER_DAY, 40);

const planFor = (tier) => PLANS[tier] || PLANS[0];

const allowanceFor = async (db, user) => {
    const tier = user?.tier || 0;
    const plan = planFor(tier);
    const since = new Date(Date.now() - plan.windowDays * DAY_MS);
    const q = { userId: user.userId, createdAt: { $gte: since }, counted: true };
    const [used, oldest] = await Promise.all([
        db.collection('compose_attempts').countDocuments(q),
        db.collection('compose_attempts').find(q, { projection: { createdAt: 1 } }).sort({ createdAt: 1 }).limit(1).toArray(),
    ]);
    return {
        tier,
        checks: plan.checks,
        windowDays: plan.windowDays,
        used,
        left: Math.max(0, plan.checks - used),
        resetsAt: oldest[0] ? new Date(oldest[0].createdAt.getTime() + plan.windowDays * DAY_MS) : null,
    };
};

const planTable = () => [0, 1, 2].map((tier) => ({ tier, checks: PLANS[tier].checks, windowDays: PLANS[tier].windowDays }));

module.exports = { PLANS, SETS_PER_DAY, planFor, allowanceFor, planTable };
