// The image build has no API, so pages with live data are first drawn without
// it. They must expire at once, or every deploy hides the learner count, the
// songs and the sale strip until the normal refresh time runs out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');

test('apiGet gives the build-time copy one second when asked to', () => {
    const seo = read('lib/seo.js');
    assert.match(seo, /NEXT_PHASE === 'phase-production-build'/);
    assert.match(seo, /freshAfterDeploy && BUILDING \? 1 : revalidate/);
});

test('the home page counts, songs and sale strip refresh right after a deploy', () => {
    const page = read('app/page.jsx');
    for (const path of ['/api/stats', '/api/lyrics']) {
        assert.ok(page.includes(`apiGet('${path}', { revalidate, freshAfterDeploy: true })`), path);
    }
    assert.match(read('lib/saleOffer.js'), /freshAfterDeploy: true/);
    assert.match(read('lib/proof.js'), /freshAfterDeploy: true/);
});
