import { apiGet } from '@/lib/seo';

// The signed-out Lifetime offer ({ amount, sale, owned }) for server pages,
// so a running sale's strip is in the HTML above the public header
// (components/SaleStrip) and never pushes the page down after load. Null when
// there is no Lifetime price or the API didn't answer.
export async function getSaleOffer(revalidate = 900) {
    const res = await apiGet('/api/pricing/offer', { revalidate, freshAfterDeploy: true });
    return res?.success ? res.lifetime || null : null;
}
