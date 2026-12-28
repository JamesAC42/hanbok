import { getSaleOffer } from '@/lib/saleOffer';
import { SaleOfferProvider } from '@/components/SaleOfferContext';

export const metadata = {
    title: 'Get the Hanbok app',
    description: 'Install Hanbok on your Android phone, iPhone or computer. It opens full screen from your home screen and keeps you signed in.',
    alternates: { canonical: '/app' },
};

// The signed-out sale offer for the public header's sale strip (see HeaderNav).
export default async function Layout({ children }) {
    const sale = await getSaleOffer();
    return <SaleOfferProvider value={sale}>{children}</SaleOfferProvider>;
}
