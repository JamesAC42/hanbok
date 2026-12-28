import { getSaleOffer } from '@/lib/saleOffer';
import { SaleOfferProvider } from '@/components/SaleOfferContext';

export const metadata = {
    title: 'Hanbok Partner Program: earn 30% for 12 months',
    description: 'Teach Korean, Japanese or Chinese online? Share Hanbok with your audience and earn 30% of every payment your referrals make for their first 12 months.',
    alternates: { canonical: '/partners' },
};

// The signed-out sale offer for the public header's sale strip (see HeaderNav).
export default async function Layout({ children }) {
    const sale = await getSaleOffer();
    return <SaleOfferProvider value={sale}>{children}</SaleOfferProvider>;
}
