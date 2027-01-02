import Link from 'next/link';
import { notFound } from 'next/navigation';
import LearnShell from '@/components/learn/LearnShell';
import Quiz from '@/components/learn/Quiz';
import Tiger from '@/components/Tiger';
import PasteBox from '@/components/adlanding/PasteBox';
import TopicWords from '@/components/topik/TopicWords';
import { STUDY_LEVELS, getStudyLevel, wordLevelHref, readingLevelHref } from '@/content/topik/levels';
import { topikLevelHref } from '@/content/topik';
import { wordTopics, wordsAtLevel, topicId, wordQuiz } from '@/content/topik/words';
import { JsonLd, SITE_URL, SITE_NAME } from '@/lib/seo';
import styles from '@/styles/pages/learn.module.scss';
import own from '@/styles/pages/phrases.module.scss';
import tp from '@/styles/pages/topik.module.scss';

export const dynamicParams = false;

export function generateStaticParams() {
    return STUDY_LEVELS.map((l) => ({ level: `level-${l.level}` }));
}

export async function generateMetadata({ params }) {
    const l = getStudyLevel((await params).level);
    if (!l) return {};
    const count = wordsAtLevel(l.level).length;
    const title = `TOPIK Level ${l.level} Vocabulary: ${count} Words with Sentences`;
    const description = `${count} ${l.exam} words for level ${l.level}, sorted by topic, each in a real Korean sentence with English. Save them as flashcards and quiz yourself.`;
    const url = wordLevelHref(l.level);
    return { title, description, alternates: { canonical: url }, openGraph: { url, title, description, siteName: SITE_NAME } };
}

export default async function TopikWordsPage({ params }) {
    const l = getStudyLevel((await params).level);
    if (!l) notFound();
    const topics = wordTopics(l.level);
    const words = wordsAtLevel(l.level);
    const url = `${SITE_URL}${wordLevelHref(l.level)}`;
    return (
        <LearnShell>
            <JsonLd data={[
                {
                    '@context': 'https://schema.org',
                    '@type': 'BreadcrumbList',
                    itemListElement: [
                        { '@type': 'ListItem', position: 1, name: 'TOPIK', item: `${SITE_URL}/topik` },
                        { '@type': 'ListItem', position: 2, name: 'TOPIK vocabulary', item: `${SITE_URL}/topik-words` },
                        { '@type': 'ListItem', position: 3, name: `Level ${l.level}`, item: url },
                    ],
                },
                {
                    '@context': 'https://schema.org',
                    '@type': 'DefinedTermSet',
                    name: `TOPIK level ${l.level} vocabulary`,
                    url,
                    hasDefinedTerm: words.map((w) => ({ '@type': 'DefinedTerm', name: w.ko, description: w.en, inLanguage: 'ko' })),
                },
            ]} />
            <header className={styles.hubHeader}>
                <Tiger pose="teach" size={110} motion="bob" />
                <div>
                    <p className={styles.label}><Link href="/topik" style={{ color: 'inherit' }}>TOPIK</Link> › <Link href="/topik-words" style={{ color: 'inherit' }}>Vocabulary</Link></p>
                    <h1 className={styles.title}>TOPIK level {l.level} vocabulary list</h1>
                    <p className={styles.dek}>
                        {words.length} words for level {l.level} ({l.exam}), each in a sentence. {l.words} Save a topic
                        at a time, then come back to it as flashcards.
                    </p>
                </div>
            </header>
            <nav className={`${styles.chipRow} ${own.jumpNav}`} aria-label="Jump to a topic">
                {topics.map((t) => <a key={t.title} href={`#${topicId(t.title)}`} className={`${styles.filterChip} ${own.jump}`}>{t.title}</a>)}
                <a href="#quiz" className={`${styles.filterChip} ${own.jump}`}>Quiz</a>
            </nav>
            {topics.map((t) => (
                <section key={t.title} id={topicId(t.title)} className={`${tp.column} ${tp.topic}`}>
                    <h2 className={styles.sectionTitle}>{t.title}</h2>
                    <TopicWords words={t.words.map(({ ko, en }) => ({ ko, en }))} level={l.level} topic={topicId(t.title)}>
                        <ul className={tp.words}>
                            {t.words.map((w) => (
                                <li key={w.ko} className={tp.card}>
                                    <div className={tp.head}><b className={tp.ko} lang="ko">{w.ko}</b><span className={tp.en}>{w.en}</span></div>
                                    <p className={tp.ex} lang="ko">{w.ex}</p>
                                    <p className={tp.exEn}>{w.exEn}</p>
                                    <button type="button" className={tp.break} data-sentence={w.ex} aria-label={`Break down: ${w.ex}`}>Break it down</button>
                                </li>
                            ))}
                        </ul>
                    </TopicWords>
                </section>
            ))}
            <section id="quiz" className={`${tp.column} ${tp.topic}`}>
                <h2 className={styles.sectionTitle}>Quick quiz: level {l.level} words</h2>
                <Quiz questions={wordQuiz(l.level)} />
            </section>
            <section className={tp.column}>
                <h2 className={styles.sectionTitle}>Met a word that isn&apos;t here?</h2>
                <p className={own.groupDek}>Paste the sentence from your practice test. Hanbok explains every word and the grammar holding it together.</p>
                <div className={tp.paste}><PasteBox source="topik_words" id="topik-words-paste" /></div>
            </section>
            <nav className={`${styles.chipRow} ${own.jumpNav}`} aria-label="More TOPIK practice">
                <Link href={readingLevelHref(l.level)} className={`${styles.filterChip} ${own.jump}`}>Level {l.level} reading</Link>
                <Link href={topikLevelHref(l.level)} className={`${styles.filterChip} ${own.jump}`}>Level {l.level} grammar</Link>
                {STUDY_LEVELS.filter((o) => o.level !== l.level).map((o) => (
                    <Link key={o.level} href={wordLevelHref(o.level)} className={`${styles.filterChip} ${own.jump}`}>Level {o.level} words</Link>
                ))}
            </nav>
        </LearnShell>
    );
}
