// Which site the smoke test runs against.
// SMOKE_TARGET: production (default) or staging. SMOKE_BASE_URL overrides the URL.
const DEFAULT_URL = {
    production: 'https://hanbokstudy.com',
    staging: 'https://staging.hanbokstudy.com',
};

export const TARGET = process.env.SMOKE_TARGET === 'staging' ? 'staging' : 'production';
export const BASE_URL = (process.env.SMOKE_BASE_URL || DEFAULT_URL[TARGET]).replace(/\/+$/, '');

// Accounts are only ever made on staging (its own database, test Stripe).
// Production gets read-only checks: nothing there makes an account, runs a real
// breakdown, or sends analytics.
export const ON_STAGING = TARGET === 'staging';

// Tags every visit so a staging account made by the test is easy to tell apart.
export const UTM = 'utm_source=signup-smoke';
export const AD_UTM = 'utm_source=signup-smoke&utm_medium=paid_social&utm_campaign=signup-smoke';
