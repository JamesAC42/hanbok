import { TUTOR_HINT_SCRIPT } from '@/lib/accountHint';
import { getSaleOffer } from '@/lib/saleOffer';
import { SaleOfferProvider } from '@/components/SaleOfferContext';

export const metadata = {
    title: 'AI Korean, Japanese and Chinese Tutor',
    description: 'Ask Horang, Hanbok\'s AI tutor, about grammar, words and politeness in Korean, Japanese or Chinese. Your first question is free, no account needed.',
    alternates: { canonical: '/tutor' },
};

// The inline script hides the sales page before it paints for people who
// will get the chat app (see lib/accountHint), so it doesn't flash.
// The sale offer is for the public header's sale strip (see HeaderNav).
export default async function Layout({ children }) {
    const sale = await getSaleOffer();
    return (
        <SaleOfferProvider value={sale}>
            <script dangerouslySetInnerHTML={{ __html: TUTOR_HINT_SCRIPT }} />
            {children}
        </SaleOfferProvider>
    );
}
