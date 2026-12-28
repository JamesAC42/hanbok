import Link from 'next/link';
import LearnShell from '@/components/learn/LearnShell';
import LiveDemo from '@/components/adlanding/LiveDemo';
import PasteBox from '@/components/adlanding/PasteBox';
import { Hero, Reviews, FinalCta } from '@/components/adlanding/LandingParts';
import { KO_PRESETS } from '@/content/adlanding/presets';
import { getProof } from '@/lib/proof';
import { ONE_LINER } from '@/lib/brand';
import styles from '@/styles/pages/adlanding.module.scss';
import { getSaleOffer } from '@/lib/saleOffer';

// Server-rendered so the reviews and counts are in the HTML. Metadata lives in layout.jsx.
export const revalidate = 900;

const FEATURES = [
    { title: 'Break down any sentence', text: 'Paste a line and see every word, particle and ending explained, with a natural translation.', href: '/korean-sentence-analyzer', tone: 'toneRead' },
    { title: 'Hear it said', text: 'Natural audio for every sentence, slowed down when you need it.', tone: 'toneUnd' },
    { title: 'Flashcards that remember where', text: 'Save a word in one tap. It comes back with the sentence you found it in. Export to Anki if you like.', tone: 'toneKeep' },
    { title: 'Ask the tutor', text: 'Horangi answers follow-up questions about any sentence you break down.', tone: 'toneFlame' },
    { title: 'Grammar lessons and practice', text: 'Every pattern you meet is named, explained and turned into practice.', href: '/grammar', tone: 'toneUnd' },
    { title: 'Songs line by line', text: 'K-pop and J-pop lyrics broken down one line at a time.', href: '/lyrics', tone: 'toneRead' },
    { title: 'Speak', text: 'Practice short conversations out loud with an AI partner. In beta.', href: '/speak', tone: 'toneKeep' },
    { title: 'Read from photos and the web', text: 'Pull text out of a screenshot, or break down sentences on any page with the Chrome extension.', href: '/extension', tone: 'toneFlame' },
];

const LANGUAGES = ['Korean', 'Japanese', 'Chinese', 'Spanish', 'French', 'Italian', 'German', 'Dutch', 'Russian', 'Turkish'];

const CONTACT = [
    { label: 'Discord', text: 'Chat with other learners and with us', href: 'https://discord.gg/EQVvphzctc' },
    { label: 'Feedback forum', text: 'Report a bug or ask for a feature', href: '/feedback' },
    { label: 'X (Twitter)', text: 'Development updates', href: 'https://x.com/fifltriggi' },
    { label: 'Email', text: 'admin@hanbokstudy.com', href: 'mailto:admin@hanbokstudy.com' },
];

export default async function AboutPage() {
    const [{ stats }, sale] = await Promise.all([getProof(revalidate), getSaleOffer(revalidate)]);
    return (
        <LearnShell bleed sale={sale}>
            <div className={styles.page}>
                <Hero
                    eyebrow="About Hanbok"
                    title={<h1 className={`${styles.heroTitle} ${styles.heroTitleSm}`}>Learn from the sentences <em>you actually care about</em></h1>}
                    sub="Shows, songs, texts from friends. Hanbok explains every piece of a sentence, then helps you keep what you learned."
                >
                    <LiveDemo presets={KO_PRESETS} lang="ko" source="about_top" />
                </Hero>

                <section className={styles.section}>
                    <h2 className={styles.sectionTitle}>What&apos;s in it</h2>
                    <p className={styles.sectionDek}>{ONE_LINER}</p>
                    <ul className={styles.aboutGrid}>
                        {FEATURES.map((f) => (
                            <li key={f.title} className={`${styles.aboutCard} ${styles[f.tone]}`}>
                                <h3>{f.href ? <Link href={f.href}>{f.title}</Link> : f.title}</h3>
                                <p>{f.text}</p>
                            </li>
                        ))}
                    </ul>
                    <p className={styles.aboutLangs}>
                        <b>Works for</b>
                        {LANGUAGES.map((l) => <span key={l}>{l}</span>)}
                    </p>
                </section>

                <Reviews stats={stats} />

                <section className={styles.section}>
                    <h2 className={styles.sectionTitle}>Who makes it</h2>
                    <div className={styles.aboutStory}>
                        <p>
                            Hanbok opened its first beta in February 2025. It is independent, and it is paid for by the
                            learners who subscribe to Plus.
                        </p>
                        <p>
                            Most of what gets built next comes from learners. Tell us what&apos;s missing on the{' '}
                            <Link href="/feedback">feedback forum</Link> or on Discord, and see what changed lately on{' '}
                            <Link href="/updates">What&apos;s new</Link>.
                        </p>
                        <p>
                            Wondering how it stacks up against Mirinae, Migaku, Yomitan or ChatGPT? See{' '}
                            <Link href="/alternatives">Hanbok and the alternatives</Link>, with prices checked on each tool&apos;s own site.
                        </p>
                    </div>
                    <ul className={styles.aboutContact}>
                        {CONTACT.map((c) => (
                            <li key={c.label}>
                                <a href={c.href} {...(c.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                                    <b>{c.label}</b>
                                    <span>{c.text}</span>
                                </a>
                            </li>
                        ))}
                    </ul>
                </section>

                <FinalCta source="about" title="Try it on a sentence of your own">
                    <p className={styles.finalSub}>Paste a line from a show, a song or a text.</p>
                    <PasteBox lang="ko" source="about" id="about-try-bottom" tone="dark" placeholder="Paste the line here" />
                </FinalCta>
            </div>
        </LearnShell>
    );
}
