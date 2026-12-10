import { getProof } from '@/lib/proof';
import { Reviews } from '@/components/adlanding/LandingParts';

// Live review counts. Render this inside <Suspense> so the hero and the
// static article are not held up by /api/stats.
export async function ProofReviews({ revalidate } = {}) {
    const { stats } = await getProof(revalidate);
    return <Reviews stats={stats} />;
}
