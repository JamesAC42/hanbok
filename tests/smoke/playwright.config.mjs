import { defineConfig } from '@playwright/test';
import { PROFILES } from './lib/profiles.mjs';
import { BASE_URL } from './lib/target.mjs';

// Sign-up smoke test. Runs in GitHub Actions (.github/workflows/signup-smoke.yml)
// after every deploy and hourly against production. See README.md.
export default defineConfig({
    testDir: '.',
    testMatch: /.*\.spec\.mjs$/,
    timeout: 120_000,
    expect: { timeout: 20_000 },
    // A check only counts as failing if it fails three times in a row, so a
    // slow Google script or one dropped request doesn't open an issue.
    retries: process.env.CI ? 2 : 0,
    workers: process.env.CI ? 4 : 3,
    fullyParallel: true,
    outputDir: 'results/artifacts',
    reporter: [
        ['list'],
        ['json', { outputFile: 'results/results.json' }],
        ['html', { outputFolder: 'results/html', open: 'never' }],
    ],
    use: {
        baseURL: BASE_URL,
        screenshot: 'only-on-failure',
        trace: 'on-first-retry',
        actionTimeout: 20_000,
        navigationTimeout: 45_000,
    },
    projects: PROFILES.map((p) => ({ name: p.name, use: p.use })),
});
