import Link from 'next/link';
import LearnShell from '@/components/learn/LearnShell';
import Tiger from '@/components/Tiger';
import PasteBox from '@/components/adlanding/PasteBox';
import { Faq } from '@/components/adlanding/LandingParts';
import { STUDY_LEVELS, wordLevelHref, readingLevelHref } from '@/content/topik/levels';
import { TOPIK_LEVELS, topikLevelHref } from '@/content/topik';
import { wordTotal } from '@/content/topik/words';
import { passageTotal } from '@/content/topik/reading';
import { EXAM_YEAR, DATES_CHECKED, upcomingSittings, SECTIONS, PASS_MARKS } from '@/content/topik/exam';
import { JsonLd, SITE_URL } from '@/lib/seo';
import styles from '@/styles/pages/learn.module.scss';
import own from '@/styles/pages/phrases.module.scss';
import tp from '@/styles/pages/topik.module.scss';

const TITLE = `TOPIK ${EXAM_YEAR}: Test Dates, Levels and Free Practice`;
const DESCRIPTION = `TOPIK ${EXAM_YEAR} test dates in Korea and abroad, the score for each level, and free practice: word lists, grammar and reading texts for TOPIK I and II.`;

// Rebuilt daily so sittings that have passed drop off the list.
export const revalidate = 86400;

export const metadata = {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: '/topik' },
    openGraph: { url: '/topik', title: TITLE, description: DESCRIPTION },
};

const FAQ = [
    { q: `When is the TOPIK in ${EXAM_YEAR}?`, a: 'Paper tests are on January 10 (Korea only), April 11, May 16, July 4, October 17 and November 14. Outside Korea some of them are held a day earlier. Computer tests (IBT) are on February 20 (Korea only), March 20, June 12, August 28, October 23 and November 27.' },
    { q: 'Can I take every sitting outside Korea?', a: 'No. Each test centre abroad chooses which sittings it runs and sets its own sign-up dates, often earlier than the ones in Korea. Check with the Korean embassy, consulate or education centre near you.' },
    { q: 'What is the difference between TOPIK I and TOPIK II?', a: 'TOPIK I is for beginners and gives level 1 or 2. It has listening and reading. TOPIK II gives levels 3 to 6 and adds writing. You choose which one to take, and your total score decides the level.' },
    { q: 'Which TOPIK level do I need?', a: 'It depends on who is asking. Many Korean universities ask for level 3 or 4 for a degree taught in Korean. Check the exact requirement with the school, employer or visa office before you book a test.' },
    { q: 'How long is a TOPIK score valid?', a: 'Two years from the day the results come out.' },
];

export default function TopikHub() {
    const sittings = upcomingSittings();
    return (
        <LearnShell>
            <JsonLd data={[
                {
                    '@context': 'https://schema.org',
                    '@type': 'FAQPage',
                    mainEntity: FAQ.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
                },
                { '@context': 'https://schema.org', '@type': 'WebPage', name: TITLE, description: DESCRIPTION, url: `${SITE_URL}/topik` },
            ]} />
            <header className={styles.hubHeader}>
                <Tiger pose="teach" size={110} motion="bob" />
                <div>
                    <p className={styles.label}>TOPIK {EXAM_YEAR}</p>
                    <h1 className={styles.title}>Get ready for the TOPIK</h1>
                    <p className={styles.dek}>
                        {wordTotal} words in sentences, {passageTotal} reading texts and the grammar for every level, all free
                        to read. Plus the {EXAM_YEAR} test dates and the score you need.
                    </p>
                </div>
            </header>

            <section className={tp.column}>
                <h2 className={styles.sectionTitle} id="practice">Practice by level</h2>
                <ul className={tp.levels}>
                    {STUDY_LEVELS.map((l) => (
                        <li key={l.level} className={tp.level}>
                            <h3>Level {l.level} <small>({l.exam})</small></h3>
                            <p>{l.words}</p>
                            <div className={tp.levelLinks}>
                                <Link href={wordLevelHref(l.level)}>Words</Link>
                                <Link href={readingLevelHref(l.level)}>Reading</Link>
                                <Link href={topikLevelHref(l.level)}>Grammar</Link>
                            </div>
                        </li>
                    ))}
                </ul>
                <p className={own.groupDek} style={{ marginTop: '1rem' }}>
                    Aiming higher? See the grammar for {TOPIK_LEVELS.slice(4).map((l, i) => (
                        <span key={l.level}>{i > 0 && ' and '}<Link href={topikLevelHref(l.level)}>level {l.level}</Link></span>
                    ))}.
                </p>
            </section>

            <section className={tp.column}>
                <h2 className={styles.sectionTitle} id="dates">TOPIK {EXAM_YEAR} test dates</h2>
                <ul className={tp.dates}>
                    {sittings.map((s) => (
                        <li key={s.name} className={tp.date}>
                            <b>{s.day}</b>
                            <span>{s.name} ({s.type.toLowerCase()}{s.abroad ? '' : ', Korea only'})</span>
                            <span>{s.register === 'Closed' ? 'Sign-up closed' : `Sign-up in Korea: ${s.register}`}. Results: {s.results}</span>
                        </li>
                    ))}
                </ul>
                <p className={own.groupDek}>
                    From the {EXAM_YEAR} schedule announced in Korea in autumn 2026, checked {DATES_CHECKED}. Abroad, each test
                    centre picks its sittings and its own sign-up dates, so confirm with yours or on{' '}
                    <a href="https://www.topik.go.kr" rel="noopener noreferrer" target="_blank">topik.go.kr</a> before you plan around one.
                </p>
            </section>

            <section className={`${tp.column} ${tp.body}`}>
                <h2 className={styles.sectionTitle} id="levels">What score do you need for each level?</h2>
                <p>On the paper test, your total score decides your level:</p>
                <div className={tp.tableWrap}>
                    <table className={tp.table}>
                        <thead><tr><th>Level</th><th>Test</th><th>Score needed</th></tr></thead>
                        <tbody>
                            {PASS_MARKS.map((p) => (
                                <tr key={p.level}><td>Level {p.level}</td><td>{p.exam}</td><td>{p.score} of {p.level < 3 ? 200 : 300}</td></tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {SECTIONS.map((s) => <p key={s.exam}><b>{s.exam} (levels {s.levels}).</b> {s.parts} {s.total} points in all.</p>)}
                <p>The computer test (IBT) has fewer questions and its own scoring, so these numbers don&apos;t apply to it.</p>
            </section>

            <section className={`${tp.column} ${tp.body}`}>
                <h2 className={styles.sectionTitle} id="plan">A simple week of study</h2>
                <ul>
                    <li><b>Three days:</b> one topic of 20 words. Read the sentences and save the words you didn&apos;t know.</li>
                    <li><b>Two days:</b> two or three grammar points from your level, with the look-alikes next to them.</li>
                    <li><b>One day:</b> a reading text, without the English. Tap only the words that stop you.</li>
                    <li><b>Every day:</b> five minutes of flashcards, so last week&apos;s words are still there on test day.</li>
                </ul>
            </section>

            <section className={tp.column}>
                <h2 className={styles.sectionTitle}>Stuck on a sentence from a practice test?</h2>
                <p className={own.groupDek}>Paste it. Hanbok explains every word and the grammar holding it together.</p>
                <div className={tp.paste}><PasteBox source="topik_hub" id="topik-hub-paste" /></div>
            </section>
            <Faq items={FAQ} title="TOPIK questions" />
        </LearnShell>
    );
}
