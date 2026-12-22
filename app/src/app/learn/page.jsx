import Link from 'next/link';
import LearnShell from '@/components/learn/LearnShell';
import Tiger from '@/components/Tiger';
import LearnHub from '@/components/learn/LearnHub';
import GrammarLevels from '@/components/learn/GrammarLevels';
import { articles, LEVELS, TOPICS } from '@/content/learn';
import { JsonLd, SITE_URL } from '@/lib/seo';
import { buildItemList } from '@/lib/structuredData';
import styles from '@/styles/pages/learn.module.scss';

export const metadata = {
    title: 'Korean Grammar Guides',
    description: 'Korean grammar guides you can tap: particles, verb endings and sentence structure, with examples that break down word by word.',
    alternates: { canonical: '/learn' },
};

export default function LearnIndex() {
    const list = articles;
    // Plain data for the client hub: no Body components cross the boundary.
    const items = list.map(({ meta }) => ({
        slug: meta.slug,
        language: meta.language,
        title: meta.title,
        shortTitle: meta.shortTitle,
        description: meta.description,
        level: meta.level,
        topic: meta.topic,
        minutes: meta.minutes,
        color: meta.color,
        forms: (meta.grammar || []).map((g) => `${g.form} ${g.label}`).join(' '),
    }));
    // Same topic groups LearnHub paints on the first render (no level, topic, or text filter).
    const rendered = TOPICS.flatMap((topic) => items.filter((item) => item.topic === topic.key));
    const itemList = buildItemList({
        name: 'Korean grammar guides',
        url: `${SITE_URL}/learn`,
        items: rendered.map((item) => ({
            name: item.title,
            url: `${SITE_URL}/learn/${item.slug}`,
        })),
    });
    return (
        <LearnShell>
            <JsonLd data={[
                {
                    '@context': 'https://schema.org',
                    '@type': 'CollectionPage',
                    name: 'Korean grammar guides',
                    url: `${SITE_URL}/learn`,
                    hasPart: list.map(({ meta }) => ({ '@type': 'Article', headline: meta.title, url: `${SITE_URL}/learn/${meta.slug}` })),
                },
                itemList,
            ].filter(Boolean)} />
            <header className={styles.hubHeader}>
                <Tiger pose="wave" size={110} motion="bob" />
                <div>
                    <p className={styles.label}>Korean grammar</p>
                    <h1 className={styles.title}>Korean grammar guides</h1>
                    <p className={styles.dek}>
                        Korean grammar in short guides with Horangi, sorted by topic and level. Every example is a real Hanbok breakdown: tap a word, save it, then check yourself. Tell us where you are and we&rsquo;ll pick what to read next.
                    </p>
                    <p className={styles.dek}>
                        Stuck on a sentence of your own? Paste it into the{' '}
                        <Link href="/korean-sentence-analyzer">free Korean sentence analyzer</Link>, or look up a
                        word from a drama in <Link href="/phrases">Korean phrases</Link>. Looking for one ending or
                        pattern, like -잖아 or -는 것 같다? See <Link href="/grammar">Korean grammar patterns</Link>, or{' '}
                        <a href="#grammar-by-level">all grammar by level</a> once you&rsquo;re past the basics.
                    </p>
                </div>
            </header>
            <LearnHub items={items} topics={TOPICS} levels={LEVELS} />
            <GrammarLevels />
        </LearnShell>
    );
}
