import { phrases, getPhrase } from '@/content/phrases';
import { wordCard, WORD_CARD_SIZE } from '@/lib/wordCard';

export const size = WORD_CARD_SIZE;
export const contentType = 'image/png';
// Drawn at build time, one per page.
export function generateStaticParams() {
    return phrases.map(({ slug }) => ({ slug }));
}

export const alt = 'Korean word card from Hanbok';

export default async function Image({ params }) {
    const { slug } = await params;
    const p = getPhrase(slug);
    return wordCard({
        eyebrow: 'KOREAN MEANING',
        word: p?.ko || 'Hanbok',
        roman: p?.roman || '',
        meaning: p?.meaning || '',
    });
}
