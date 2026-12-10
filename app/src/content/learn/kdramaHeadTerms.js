// Head terms on the K-drama words guide that each have a phrase page.
// Slugs are confirmed against phrases.json (see app/test/internalLinks.test.mjs).
export const KDRAMA_HEAD_TERMS = [
    { ko: '사랑해', slug: 'saranghae' },
    { ko: '여보', slug: 'yeobo' },
    { ko: '선배', slug: 'sunbae' },
    { ko: '아저씨', slug: 'ahjussi' },
    { ko: '누나', slug: 'noona' },
    { ko: '언니', slug: 'unnie' },
    { ko: '오빠', slug: 'oppa' },
    { ko: '애교', slug: 'aegyo' },
    { ko: '대박', slug: 'daebak' },
    { ko: '아이고', slug: 'aigoo' },
];

const byKo = new Map(KDRAMA_HEAD_TERMS.map((term) => [term.ko, term.slug]));

export const headTermSlug = (ko) => byKo.get(ko) || null;
