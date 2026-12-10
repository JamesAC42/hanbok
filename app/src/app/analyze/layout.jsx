import { JsonLd } from '@/lib/seo';
import { analyzeWebApplicationJsonLd } from '@/lib/structuredData';

export const metadata = {
    title: 'Korean sentence analyzer',
    description: 'Paste any Korean, Japanese or Chinese sentence and get a word-by-word breakdown with grammar, readings, translation and audio.',
    alternates: { canonical: '/analyze' },
};

export default function Layout({ children }) {
    return (
        <>
            <JsonLd data={analyzeWebApplicationJsonLd()} />
            {children}
        </>
    );
}
