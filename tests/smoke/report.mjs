// Turns Playwright's results/results.json into a pass/fail table for the job
// summary and, when asked, opens, updates or closes the GitHub issue for the
// target (labels signup-smoke + production|staging).
//
// env: SMOKE_TARGET, GITHUB_TOKEN, GITHUB_REPOSITORY, GITHUB_STEP_SUMMARY,
//      SMOKE_REPORT_ISSUE=true, SMOKE_RUN_URL, SMOKE_CONTEXT (what was deployed),
//      SMOKE_ASSIGNEE (assigned on a new production issue)
import { readFileSync, writeFileSync, appendFileSync, existsSync } from 'node:fs';
import { PROFILES } from './lib/profiles.mjs';

const TARGET = process.env.SMOKE_TARGET === 'staging' ? 'staging' : 'production';
const SITE = TARGET === 'staging' ? 'https://staging.hanbokstudy.com' : 'https://hanbokstudy.com';
const RUN_URL = process.env.SMOKE_RUN_URL || '';
const CONTEXT = process.env.SMOKE_CONTEXT || '';
const MARK = '<!-- signup-smoke';

const stripAnsi = (s) => String(s || '').replace(/\u001b\[[0-9;]*m/g, '');
const oneLine = (s, max = 220) => (stripAnsi(s).split('\n').map((l) => l.trim()).find(Boolean) || '')
    .replace(/^Error:\s*/, '').replace(/\|/g, '/').slice(0, max);

const collect = () => {
    const file = 'results/results.json';
    if (!existsSync(file)) return { checks: [], broken: 'Playwright wrote no results (it crashed or never started).' };
    const json = JSON.parse(readFileSync(file, 'utf8'));
    const checks = [];
    const walk = (suite) => {
        for (const spec of suite.specs || []) {
            for (const t of spec.tests || []) {
                const last = t.results?.[t.results.length - 1] || {};
                const error = last.errors?.[0]?.message || last.error?.message || '';
                checks.push({
                    title: spec.title,
                    project: t.projectName,
                    status: t.status, // expected | unexpected | flaky | skipped
                    error: oneLine(error),
                    notes: (t.annotations || []).filter((a) => a.type !== 'skip').map((a) => `${a.type}: ${a.description}`),
                });
            }
        }
        (suite.suites || []).forEach(walk);
    };
    (json.suites || []).forEach(walk);
    if (json.errors?.length) return { checks, broken: oneLine(json.errors[0].message, 400) };
    return { checks };
};

const { checks, broken } = collect();
const failed = checks.filter((c) => c.status === 'unexpected');
const flaky = checks.filter((c) => c.status === 'flaky');
const ran = checks.filter((c) => c.status !== 'skipped');
const ok = !broken && failed.length === 0 && ran.length > 0;

const ICON = { expected: '✅', flaky: '⚠️', unexpected: '❌', skipped: '·' };
const titles = [...new Set(checks.map((c) => c.title))];
const label = (name) => PROFILES.find((p) => p.name === name)?.label || name;

const table = () => {
    if (!titles.length) return '';
    const head = `| Check | ${PROFILES.map((p) => p.label).join(' | ')} |\n|---|${PROFILES.map(() => ':-:').join('|')}|`;
    const rows = titles.map((title) => `| ${title} | ${PROFILES.map((p) => ICON[checks.find((c) => c.title === title && c.project === p.name)?.status] || ' ').join(' | ')} |`);
    return [head, ...rows].join('\n');
};

const failures = () => failed.map((c) => `- **${c.title}** in ${label(c.project)}: ${c.error || 'failed'}`).join('\n');

// Annotations: what a try led to (breakdown or wall), skips, page errors.
const notes = () => {
    const lines = checks.filter((c) => c.notes.length).map((c) => `- ${c.title}, ${label(c.project)}: ${c.notes.join('; ')}`);
    return lines.length ? `\n<details><summary>Notes (${lines.length})</summary>\n\n${lines.join('\n')}\n</details>` : '';
};

const body = () => [
    ok ? `**Sign-up smoke test passed on ${TARGET}** (${SITE}).` : `**Sign-up smoke test FAILED on ${TARGET}** (${SITE}).`,
    CONTEXT && `Tested: ${CONTEXT}`,
    RUN_URL && `Run: ${RUN_URL} (screenshots and traces are in the run's \`signup-smoke-results\` artifact)`,
    broken && `\nThe test itself didn't run properly: ${broken}`,
    failed.length ? `\n### What failed\n${failures()}` : '',
    flaky.length ? `\nPassed only on a retry: ${flaky.map((c) => `${c.title} (${label(c.project)})`).join(', ')}` : '',
    `\n${table()}`,
    notes(),
    '\n✅ passed · ❌ failed 3 times in a row · ⚠️ passed on a retry · `·` not run for this browser',
].filter(Boolean).join('\n');

const summary = body();
writeFileSync('results/summary.md', `${summary}\n`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
console.log(summary);

// --- GitHub issue -----------------------------------------------------------

const signature = broken ? 'broken' : failed.map((c) => `${c.title}@${c.project}`).sort().join(',');

const api = async (path, init = {}) => {
    const res = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}${path}`, {
        ...init,
        headers: {
            authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
            accept: 'application/vnd.github+json',
            'content-type': 'application/json',
            'x-github-api-version': '2022-11-28',
        },
    });
    if (!res.ok && res.status !== 422) throw new Error(`${init.method || 'GET'} ${path}: ${res.status} ${await res.text()}`);
    return res.status === 204 ? null : res.json().catch(() => null);
};

const ensureLabels = async () => {
    const want = [
        ['signup-smoke', 'b60205', 'Sign-up smoke test (tests/smoke) found sign-up broken'],
        [TARGET, TARGET === 'production' ? 'd93f0b' : 'fbca04', `Found on ${TARGET}`],
    ];
    for (const [name, color, description] of want) {
        await api('/labels', { method: 'POST', body: JSON.stringify({ name, color, description }) }); // 422 = exists
    }
};

const reportIssue = async () => {
    await ensureLabels();
    const open = (await api(`/issues?state=open&labels=signup-smoke,${TARGET}&per_page=10`)) || [];
    const issue = open.find((i) => !i.pull_request);
    const marker = `${MARK} ${JSON.stringify({ signature, at: new Date().toISOString() })} -->`;

    if (ok) {
        if (!issue) return;
        await api(`/issues/${issue.number}/comments`, { method: 'POST', body: JSON.stringify({ body: `Passing again.\n\n${summary}\n${marker}` }) });
        await api(`/issues/${issue.number}`, { method: 'PATCH', body: JSON.stringify({ state: 'closed', state_reason: 'completed' }) });
        console.log(`Closed #${issue.number}`);
        return;
    }

    if (!issue) {
        const what = broken ? 'the test could not run' : `${failed.length} check${failed.length === 1 ? '' : 's'} failing`;
        const created = await api('/issues', {
            method: 'POST',
            body: JSON.stringify({
                title: `Sign-up broken on ${TARGET}: ${what}`,
                body: `${summary}\n\nThis issue updates itself: the test comments when what fails changes, and closes it once everything passes.\n${marker}`,
                labels: ['signup-smoke', TARGET],
                ...(TARGET === 'production' && process.env.SMOKE_ASSIGNEE ? { assignees: [process.env.SMOKE_ASSIGNEE] } : {}),
            }),
        });
        console.log(`Opened #${created?.number}`);
        return;
    }

    // Already open: comment when what fails changes, or once a day while it doesn't.
    const comments = (await api(`/issues/${issue.number}/comments?per_page=100`)) || [];
    const marks = [issue.body, ...comments.map((c) => c.body)]
        .map((b) => String(b || '').match(/<!-- signup-smoke (\{.*?\}) -->/))
        .filter(Boolean)
        .map((m) => { try { return JSON.parse(m[1]); } catch { return null; } })
        .filter(Boolean);
    const last = marks[marks.length - 1];
    const stale = !last || Date.now() - Date.parse(last.at) > 24 * 3600 * 1000;
    if (last?.signature === signature && !stale) {
        console.log(`#${issue.number} already reports this failure`);
        return;
    }
    const intro = last?.signature === signature ? 'Still failing.' : 'What fails changed.';
    await api(`/issues/${issue.number}/comments`, { method: 'POST', body: JSON.stringify({ body: `${intro}\n\n${summary}\n${marker}` }) });
    console.log(`Commented on #${issue.number}`);
};

if (process.env.SMOKE_REPORT_ISSUE === 'true') {
    try {
        await reportIssue();
    } catch (e) {
        console.error(`Could not update the GitHub issue: ${e.message}`);
        process.exitCode = 1;
    }
}
if (!ok) process.exitCode = 1;
