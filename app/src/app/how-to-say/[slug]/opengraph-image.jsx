import { sayings, getSaying } from '@/content/how-to-say';
import { wordCard, WORD_CARD_SIZE } from '@/lib/wordCard';

export const size = WORD_CARD_SIZE;
export const contentType = 'image/png';
// Drawn at build time, one per page.
export function generateStaticParams() {
    return sayings.map(({ slug }) => ({ slug }));
}

export const alt = 'How to say it in Korean, from Hanbok';

const clip = (t, n) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

export default async function Image({ params }) {
    const { slug } = await params;
    const s = getSaying(slug);
    return wordCard({
        eyebrow: s ? `HOW TO SAY "${clip(s.english.toUpperCase(), 28)}" IN KOREAN` : 'HOW TO SAY IT IN KOREAN',
        word: s?.answer.ko || 'Hanbok',
        roman: s?.answer.roman || '',
        meaning: s?.answer.en || '',
    });
}
