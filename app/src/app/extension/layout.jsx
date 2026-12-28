import { getSaleOffer } from '@/lib/saleOffer';
import { SaleOfferProvider } from '@/components/SaleOfferContext';

export const metadata = {
    title: 'Hanbok for Chrome',
    description: 'Select any sentence on any web page to get a word-by-word breakdown, save new words to your Hanbok deck, and see the words you know highlighted wherever you read.',
    alternates: { canonical: '/extension' },
};

// The signed-out sale offer for the public header's sale strip (see HeaderNav).
export default async function Layout({ children }) {
    const sale = await getSaleOffer();
    return <SaleOfferProvider value={sale}>{children}</SaleOfferProvider>;
}
