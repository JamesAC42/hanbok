import { apiGet } from '@/lib/seo';

// Live site counts for the social-proof block. Null when the API is down,
// and the block then leaves the numbers out.
export async function getProof(revalidate = 900) {
    const res = await apiGet('/api/stats', { revalidate, freshAfterDeploy: true });
    return { stats: res?.success ? res.stats : null };
}
