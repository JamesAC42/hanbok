import { apiGet } from '@/lib/seo';

// Live numbers for the social-proof block: site counts from our API and the
// public repo's GitHub stars. Anything that fails to load is left out.
export async function getProof(revalidate = 900) {
    const [statsRes, repo] = await Promise.all([
        apiGet('/api/stats', { revalidate }),
        fetch('https://api.github.com/repos/JamesAC42/hanbok', { next: { revalidate: 86400 }, headers: { Accept: 'application/vnd.github+json' } })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
    ]);
    return {
        stats: statsRes?.success ? statsRes.stats : null,
        stars: typeof repo?.stargazers_count === 'number' ? repo.stargazers_count : null,
    };
}
