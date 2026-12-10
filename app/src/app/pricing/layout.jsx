import { JsonLd } from '@/lib/seo';
import { pricingOfferCatalog } from '@/lib/structuredData';

export const metadata = {
    title: 'Hanbok pricing',
    description: 'Start free with Hanbok, then upgrade for unlimited sentence breakdowns, audio, flashcards and the AI tutor.',
    alternates: { canonical: '/pricing' },
};

export default function Layout({ children }) {
    return (
        <>
            <JsonLd data={pricingOfferCatalog()} />
            {children}
        </>
    );
}
