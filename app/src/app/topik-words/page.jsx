import Link from 'next/link';
import LearnShell from '@/components/learn/LearnShell';
import Tiger from '@/components/Tiger';
import { Faq } from '@/components/adlanding/LandingParts';
import { STUDY_LEVELS, wordLevelHref } from '@/content/topik/levels';
import { wordTopics, wordsAtLevel, wordTotal, topicId } from '@/content/topik/words';
import { JsonLd, SITE_URL } from '@/lib/seo';
import { buildItemList } from '@/lib/structuredData';
import styles from '@/styles/pages/learn.module.scss';
import own from '@/styles/pages/phrases.module.scss';

const TITLE = 'TOPIK Vocabulary List: Levels 1 to 4, with Sentences';
const DESCRIPTION = `${wordTotal} TOPIK I and TOPIK II words sorted by level and topic, each in a real Korean sentence with English. Save a topic as flashcards in one tap.`;

export const metadata = {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: '/topik-words' },
    openGraph: { url: '/topik-words', title: TITLE, description: DESCRIPTION },
};

const FAQ = [
    { q: 'How many words do I need for the TOPIK?', a: 'Common estimates are about 800 words for level 1, 1,500 to 2,000 for level 2, and 3,000 or more for levels 3 and 4. What counts is knowing them inside a sentence, because the test never asks for a word on its own.' },
    { q: 'Is this an official TOPIK word list?', a: 'No. We picked these words for how useful they are at each level. The test can use words that are on nobody\'s list, so practise reading whole texts too.' },
    { q: 'What is the best way to learn TOPIK vocabulary?', a: 'Take one topic of 20 words at a time. Read each sentence, save the words you don\'t know, and review them for a few minutes a day. Then read a short text at the same level and see which words come back.' },
];

export default function TopikWordsIndex() {
    return (
        <LearnShell>
            <JsonLd data={[
                buildItemList({
                    name: 'TOPIK vocabulary list',
                    url: `${SITE_URL}/topik-words`,
                    items: STUDY_LEVELS.map((l) => ({ name: `TOPIK level ${l.level} vocabulary`, url: `${SITE_URL}${wordLevelHref(l.level)}` })),
                }),
                {
                    '@context': 'https://schema.org',
                    '@type': 'FAQPage',
                    mainEntity: FAQ.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
                },
            ].filter(Boolean)} />
            <header className={styles.hubHeader}>
                <Tiger pose="teach" size={110} motion="bob" />
                <div>
                    <p className={styles.label}><Link href="/topik" style={{ color: 'inherit' }}>TOPIK</Link> › Vocabulary</p>
                    <h1 className={styles.title}>TOPIK vocabulary list</h1>
                    <p className={styles.dek}>
                        {wordTotal} words for TOPIK I and TOPIK II, by level and topic. Every word comes with a sentence
                        you can read, save and break down.
                    </p>
                </div>
            </header>
            {STUDY_LEVELS.map((l) => (
                <section key={l.level} className={own.group}>
                    <h2 className={styles.sectionTitle}><Link href={wordLevelHref(l.level)} style={{ color: 'inherit' }}>Level {l.level} words</Link> <small>({l.exam}, {wordsAtLevel(l.level).length} words)</small></h2>
                    <p className={own.groupDek}>{l.words}</p>
                    <ul className={own.grid}>
                        {wordTopics(l.level).map((t) => (
                            <li key={t.title}>
                                <Link href={`${wordLevelHref(l.level)}#${topicId(t.title)}`} className={own.tile}>
                                    <span className={own.tileSay}>{t.title}</span>
                                    <span className={own.tileRom} lang="ko">{t.words.slice(0, 3).map((w) => w.ko).join(', ')}</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
            <Faq items={FAQ} title="TOPIK vocabulary questions" />
        </LearnShell>
    );
}
