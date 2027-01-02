import Link from 'next/link';
import LearnShell from '@/components/learn/LearnShell';
import PasteBox from '@/components/adlanding/PasteBox';
import { Hero, Faq, FinalCta } from '@/components/adlanding/LandingParts';
import { competitors, compareHref, KINDS, LANG_LABEL, CHECKED_LABEL } from '@/content/compare';
import { JsonLd, SITE_URL, SITE_NAME } from '@/lib/seo';
import al from '@/styles/pages/adlanding.module.scss';
import s from '@/styles/pages/compare.module.scss';
import { FREE_WEEKLY } from '@/lib/freePlan';
import { PLAN_PRICES, formatPrice } from '@/lib/plans';
import { getSaleOffer } from '@/lib/saleOffer';

// The comparison hub: every tool learners weigh against Hanbok, grouped by the
// job it does, with an honest note on where Hanbok fits and where it doesn't.

// Card meta: "Free", "No free plan · $10/mo or $96/yr", "Free tier: 20 saved words · $14.99/mo or $119.99/yr".
function priceLine(c) {
    if (c.priceShort === 'Free') return c.freeShort.startsWith('Free') ? c.freeShort : 'Free';
    if (c.priceShort.startsWith('Free')) return c.priceShort;
    if (c.freeShort === 'No') return `No free plan · ${c.priceShort}`;
    if (c.freeShort === 'Yes') return `Free plan · ${c.priceShort}`;
    if (/trial/i.test(c.freeShort)) return `${c.freeShort} · ${c.priceShort}`;
    return `Free tier: ${c.freeShort.charAt(0).toLowerCase()}${c.freeShort.slice(1)} · ${c.priceShort}`;
}

const TITLE = 'Hanbok Alternatives: Korean and Japanese Tools Compared';
const DESCRIPTION = 'Mirinae, Migaku, Papago, Yomitan, ChatGPT and five more Korean and Japanese tools compared with Hanbok: what each is for, free plans and prices.';

export const metadata = {
    // absolute: the hub title is already long without the "| Hanbok" suffix
    title: { absolute: TITLE },
    description: DESCRIPTION,
    alternates: { canonical: '/alternatives' },
    openGraph: { url: '/alternatives', title: TITLE, description: DESCRIPTION, siteName: SITE_NAME },
    twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION },
};

const HANBOK = {
    name: 'Hanbok',
    bestFor: 'Understanding the sentences you meet in songs, shows and messages',
    languagesShort: 'Korean, Japanese, Chinese',
    freeShort: `${FREE_WEEKLY} breakdowns a week`,
    priceShort: `${formatPrice(PLAN_PRICES.plus.monthly)}/mo (Plus)`,
};

const faq = [
    {
        q: 'What is the best app to break down Korean sentences?',
        a: `The two tools built for it are Hanbok and Mirinae. Both split a sentence into words, particles and endings and name the grammar. Mirinae is Korean only and adds lessons and a graded reader. Hanbok also does Japanese and Chinese, saves flashcards from each sentence and Plus is ${formatPrice(PLAN_PRICES.plus.monthly)} a month. ChatGPT can do it too if you write the prompt, but the format changes every time.`,
    },
    {
        q: 'What is the best free tool to understand Japanese sentences?',
        a: `For a free word split, ichi.moe. For fast lookups while reading on a computer, Yomitan, which is free and open source. Neither translates the sentence or explains the grammar of the whole line. Hanbok does, with ${FREE_WEEKLY} free breakdowns a week.`,
    },
    {
        q: 'What is the difference between a translator and a sentence analyzer?',
        a: 'A translator like Papago or Google Translate gives you the sentence in English. A sentence analyzer shows how the original is built: each word with its dictionary form, what every particle and ending does, and the grammar pattern. You learn from the second one.',
    },
    {
        q: 'What should I use if I mostly learn from K-dramas or anime?',
        a: 'Language Reactor or Migaku put clickable subtitles on Netflix and YouTube while you watch. When a line still doesn\'t make sense, paste it into a sentence analyzer like Hanbok.',
    },
];

const byKind = (kind) => competitors.filter((c) => c.kind === kind);

export default async function AlternativesPage() {
    const sale = await getSaleOffer();
    const structuredData = [
        {
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name: 'Hanbok compared with other Korean and Japanese learning tools',
            itemListElement: competitors.map((c, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                name: `Hanbok vs ${c.name}`,
                url: `${SITE_URL}${compareHref(c)}`,
            })),
        },
        {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
        },
    ];

    return (
        <LearnShell bleed sale={sale}>
            <JsonLd data={structuredData} />
            <div className={al.page}>
                <Hero
                    eyebrow="Compare"
                    title={<h1 className={`${al.heroTitle} ${al.heroTitleSm}`}>Korean and Japanese sentence tools, compared</h1>}
                    sub="No one tool does it all. Translators give you the meaning, dictionaries explain one word, immersion tools help you watch and read, and sentence analyzers explain the grammar. Here is what each is for, including where Hanbok fits and where it doesn't."
                >
                    <nav className={s.jobs} aria-label="Kinds of tools">
                        {KINDS.map((k) => (
                            <a key={k.key} href={`#${k.key}`} className={`${s.job} ${s[`job_${k.key}`]}`}>
                                <b>{k.title}</b>
                                <span>{k.text}</span>
                            </a>
                        ))}
                    </nav>
                </Hero>

                <section className={al.section} aria-labelledby="table">
                    <h2 className={al.sectionTitle} id="table">Every tool in one table</h2>
                    <p className={al.sectionDek}>Prices are what each tool lists on its own site in US dollars or euros, checked in {CHECKED_LABEL} or later.</p>
                    <div className={s.tableWrap}>
                        <table className={`${s.table} ${s.hubTable}`}>
                            <thead>
                                <tr>
                                    <th scope="col">Tool</th>
                                    <th scope="col">Best for</th>
                                    <th scope="col">Languages</th>
                                    <th scope="col">Free</th>
                                    <th scope="col">Paid from</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr className={s.hubUs}>
                                    <th scope="row">{HANBOK.name}</th>
                                    <td data-label="Best for">{HANBOK.bestFor}</td>
                                    <td data-label="Languages">{HANBOK.languagesShort}</td>
                                    <td data-label="Free">{HANBOK.freeShort}</td>
                                    <td data-label="Paid from">{HANBOK.priceShort}</td>
                                </tr>
                                {competitors.map((c) => (
                                    <tr key={c.slug}>
                                        <th scope="row"><Link href={compareHref(c)}>{c.name}</Link></th>
                                        <td data-label="Best for">{c.bestFor}</td>
                                        <td data-label="Languages">{c.languagesShort}</td>
                                        <td data-label="Free">{c.freeShort}</td>
                                        <td data-label="Paid from">{c.priceShort}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>

                <section className={al.section} aria-labelledby="by-job">
                    <h2 className={al.sectionTitle} id="by-job">Pick by the job you need done</h2>
                    {KINDS.map((k) => (
                        <div key={k.key} className={`${s.group} ${s[`job_${k.key}`]}`} id={k.key}>
                            <h3>{k.title}</h3>
                            <p>{k.text}</p>
                            <div className={s.cards}>
                                {k.key === 'analyzer' && (
                                    <article className={`${s.card} ${s.cardUs}`}>
                                        <h4>Hanbok</h4>
                                        <span className={s.cardMeta}>Korean, Japanese, Chinese · Free plan · Plus {formatPrice(PLAN_PRICES.plus.monthly)} a month</span>
                                        <p>Paste a sentence and see every word, particle and ending explained, the grammar named, a translation and audio. Words become flashcards. It has no subtitle overlay for Netflix and no step-by-step course.</p>
                                        <Link href="/korean-sentence-analyzer">Try the Korean analyzer</Link>
                                        <Link href="/japanese-sentence-analyzer">Try the Japanese analyzer</Link>
                                    </article>
                                )}
                                {byKind(k.key).map((c) => (
                                    <article key={c.slug} className={s.card}>
                                        <h4>{c.name}</h4>
                                        <span className={s.cardMeta}>{LANG_LABEL[c.lang]} · {priceLine(c)}</span>
                                        <p>{c.summary}</p>
                                        <Link href={compareHref(c)}>Hanbok vs {c.name}</Link>
                                    </article>
                                ))}
                            </div>
                        </div>
                    ))}
                </section>

                <section className={al.section} aria-labelledby="fit">
                    <h2 className={al.sectionTitle} id="fit">Where Hanbok fits, and where it doesn&apos;t</h2>
                    <div className={al.prose}>
                        <p>
                            Hanbok is a sentence analyzer. It is a good pick when you meet a line in a song, a show or a message and want to know
                            exactly how it works, then keep the words as flashcards. It covers Korean, Japanese and Chinese in one account.
                        </p>
                        <p>
                            It is not the right pick for everything. For a full course from zero, look at <Link href="/vs/talk-to-me-in-korean">Talk To Me In Korean</Link> or LingoDeer.
                            For subtitles inside Netflix, use <Link href="/vs/language-reactor">Language Reactor</Link> or <Link href="/vs/migaku">Migaku</Link>.
                            For a free pop-up dictionary while reading Japanese on a computer, use <Link href="/vs/yomitan">Yomitan</Link>.
                        </p>
                    </div>
                </section>

                <Faq items={faq} title="Questions" />

                <FinalCta source="alternatives" title="See for yourself on a real sentence">
                    <PasteBox lang="ko" source="alternatives_bottom" id="alternatives-try-bottom" tone="dark" />
                </FinalCta>
            </div>
        </LearnShell>
    );
}
