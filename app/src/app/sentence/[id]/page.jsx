import { getPublicSentence } from '@/lib/share';
import SentencePageClient from './SentencePageClient';

// Rendered per request: the sentence is fetched fresh, and the analyzer reads
// the query string (which only needs a Suspense boundary on prerendered pages).
export const dynamic = 'force-dynamic';

// A refreshed or shared breakdown used to arrive as an empty page that waited
// for the scripts, then the session, then the sentence, behind the loading
// magpie. Now the server puts the breakdown in the HTML. If it can't (hidden
// from history, private, API slow), the browser fetches it as before.
export default async function SentencePage({ params }) {
    const { id } = await params;
    const sentence = await getPublicSentence(id);
    const initialSentence = sentence ? {
        analysis: sentence.analysis,
        originalLanguage: sentence.originalLanguage,
        translationLanguage: sentence.translationLanguage,
    } : null;

    return <SentencePageClient id={id} initialSentence={initialSentence} />;
}
