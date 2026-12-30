// List prices in dollars per million tokens, copied from the providers' pages
// (ai.google.dev/gemini-api/docs/pricing and developers.openai.com/api/docs/pricing,
// both read 2026-12-30). Output includes thinking. `from` is the day a new price
// starts. A model missing here is still counted, only without a price.
const PRICES = {
    'gemini-4-helium': [{ input: 1.5, cached: 0.075, output: 7.5 }],
    'gemini-4-hydrogen': [{ input: 1.5, cached: 0.075, output: 7.5 }],
    'gemini-3.8-flash': [
        { input: 0.75, cached: 0.075, output: 3.75 },
        { from: '2027-01-01', input: 1.5, cached: 0.15, output: 7.5 },
    ],
    'gemini-3.6-flash': [
        { input: 0.75, cached: 0.075, output: 3.75 },
        { from: '2027-01-01', input: 1.5, cached: 0.15, output: 7.5 },
    ],
    'gemini-3.5-flash-lite': [{ input: 0.3, cached: 0.03, output: 2.5 }],
    'gemini-3.1-flash-lite': [{ input: 0.25, cached: 0.025, output: 1.5 }],
    'gpt-6.2-sol': [{ input: 2, cached: 0.1, written: 2.5, output: 10 }],
    'gpt-6.1-terra': [{ input: 1, cached: 0.05, written: 1.25, output: 5 }],
    'gpt-6-luna': [{ input: 0.1, cached: 0.01, written: 0.125, output: 0.5 }],
    'gpt-5.5': [{ input: 5, cached: 0.5, output: 30 }],
    'gpt-4.1': [{ input: 2, cached: 0.5, output: 8 }],
};

const ALIASES = {
    // Google's "latest" name for the Flash-Lite line.
    'gemini-flash-lite-latest': 'gemini-3.5-flash-lite',
    // Google answers 3.5 Flash requests with 3.6 Flash.
    'gemini-3.5-flash': 'gemini-3.6-flash',
};

const priceFor = (model, at = new Date()) => {
    // gpt-4.1-2025-04-14 costs what gpt-4.1 does.
    const name = String(model || '').replace(/-\d{4}-\d{2}-\d{2}$/, '');
    const list = PRICES[ALIASES[name] || name];
    if (!list) return null;
    const day = new Date(at).toISOString().slice(0, 10);
    return list.filter((p) => !p.from || p.from <= day).at(-1);
};

module.exports = { priceFor };
