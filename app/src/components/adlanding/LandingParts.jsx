import Link from 'next/link';
import Mascot from '@/components/Mascot';
import Tiger from '@/components/Tiger';
import { FEATURED_REVIEWS, MORE_REVIEWS, redditProfile } from '@/lib/reviews';
import SignUpLine from '@/components/adlanding/SignUpLine';
import styles from '@/styles/pages/adlanding.module.scss';
import HeroArtPreload from '@/components/adlanding/HeroArtPreload';
import { FREE_WEEKLY } from '@/lib/freePlan';
import { PLAN_PRICES, formatPrice } from '@/lib/plans';

// Building blocks shared by the ad landing pages (the sentence analyzer pages
// and the phrase pages). Server components: everything here is in the HTML.

const fmt = (n) => (typeof n === 'number' && n > 0 ? n.toLocaleString('en-US') : null);

export function Hero({ eyebrow, title, sub, children, scene = 'ko', mascot = 'teach' }) {
    return (
        <section className={styles.hero}>
            <div className={`${styles.heroBand} ${scene === 'ja' ? styles.sceneJa : scene === 'zh' ? styles.sceneZh : styles.sceneKo}`}>
                <HeroArtPreload scene={scene} />
                <div className={styles.heroInner}>
                    {eyebrow && <span className={styles.eyebrow}>{eyebrow}</span>}
                    {title}
                    {sub && <p className={styles.heroSub}>{sub}</p>}
                </div>
            </div>
            <div className={styles.heroCard}>
                {/* The teach pose holds a 한글 board, so other languages get the wave. */}
                <Mascot pose={mascot} size={86} label="" className={styles.heroMascot} />
                {children}
            </div>
        </section>
    );
}

// Only real numbers; an item whose count didn't load is left out.
export function Proof({ stats, songCount }) {
    const items = [
        { value: fmt(stats?.totalSentences), label: 'sentences broken down' },
        { value: fmt(stats?.totalUsers), label: 'learners' },
        { value: fmt(songCount), label: 'songs explained line by line' },
    ].filter((i) => i.value);
    if (!items.length) return null;
    return (
        <ul className={styles.proof} aria-label="Hanbok in numbers">
            {items.map((i) => (
                <li key={i.label}><strong>{i.value}</strong><span>{i.label}</span></li>
            ))}
        </ul>
    );
}

// What happens after the breakdown, each with a small piece of the real UI.
// Tutor and grammar samples per language (they point at the hero sentences).
const KITS = {
    ko: {
        ask: <>Why <span lang="ko">간</span> and not <span lang="ko">가는</span>?</>,
        answer: <><b lang="ko">간</b> is past: the place you went. <b lang="ko">가는</b> is a place you&apos;re going.</>,
        pill: '-(으)ㄴ',
        rule: 'Turns a verb into a describer, in the past.',
        ex: <>가다 → <b>간</b> 식당</>,
        exEn: 'the restaurant (I) went to',
    },
    ja: {
        ask: <>Why <span lang="ja">行かない</span> if it means &ldquo;want to go&rdquo;?</>,
        answer: <>Asked as a question, <b lang="ja">〜ない？</b> is a friendly invite: &ldquo;won&apos;t you go?&rdquo;</>,
        pill: '〜に行く',
        rule: 'Go somewhere to do something.',
        ex: <>見る → <b>見に</b>行く</>,
        exEn: 'go (in order) to see',
    },
    zh: {
        ask: <>Why is there a <span lang="zh">了</span> in <span lang="zh">我想你了</span>?</>,
        answer: <>At the end, <b lang="zh">了</b> marks a change: &ldquo;I&apos;ve started missing you.&rdquo;</>,
        pill: '还没 + verb',
        rule: 'Still not done yet.',
        ex: <>睡 → <b>还没</b>睡</>,
        exEn: 'still not asleep',
    },
};

export function AfterBreakdown({ word = '존맛', wordEn = 'insanely tasty', sentence = '어제 간 식당 진짜 존맛이었어 ㅋㅋ', lang = 'ko' }) {
    const kit = KITS[lang] || KITS.ko;
    return (
        <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Then it sticks</h2>
            <div className={styles.perks}>
                <article className={`${styles.perk} ${styles.toneKeep}`}>
                    <div className={styles.vignette}>
                        <div className={styles.flash}>
                            <span className={styles.flashTag}>Flashcard</span>
                            <b lang={lang}>{word}</b>
                            <i>{wordEn}</i>
                            <small lang={lang}>{sentence}</small>
                        </div>
                    </div>
                    <h3>Save words in one tap</h3>
                    <p>Each one comes back as a flashcard, with the sentence you found it in.</p>
                </article>
                <article className={`${styles.perk} ${styles.toneFlame}`}>
                    <div className={styles.vignette}>
                        <div className={styles.chat}>
                            <p className={styles.chatMe}>{kit.ask}</p>
                            <p className={styles.chatTiger}>
                                <Tiger pose="head" size={30} label="" />
                                <span>{kit.answer}</span>
                            </p>
                        </div>
                    </div>
                    <h3>Ask the tutor why</h3>
                    <p>Horangi answers follow-up questions about any sentence you break down.</p>
                </article>
                <article className={`${styles.perk} ${styles.toneUnd}`}>
                    <div className={styles.vignette}>
                        <div className={styles.gram}>
                            <span className={styles.gramPill} lang={lang}>{kit.pill}</span>
                            <p>{kit.rule}</p>
                            <p className={styles.gramEx} lang={lang}>{kit.ex}</p>
                            <p className={styles.gramEn}>{kit.exEn}</p>
                        </div>
                    </div>
                    <h3>Grammar gets a name</h3>
                    <p>Every pattern is named and explained, with more examples and practice.</p>
                </article>
                <article className={`${styles.perk} ${styles.toneRead}`}>
                    <div className={styles.vignette}>
                        <div className={styles.wave} aria-hidden="true">
                            <span className={styles.play}>▶</span>
                            {Array.from({ length: 22 }, (_, i) => <i key={i} style={{ height: `${28 + ((i * 37) % 60)}%` }} />)}
                            <span className={styles.speed}>Slow</span>
                        </div>
                    </div>
                    <h3>Hear it said</h3>
                    <p>Natural audio for every sentence, slowed down when you need it.</p>
                </article>
            </div>
        </section>
    );
}

export const RedditIcon = () => (
    <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
        <circle cx="10" cy="10" r="10" fill="#FF4500" />
        <path fill="#fff" d="M16.7 10a1.46 1.46 0 0 0-2.47-1 7.1 7.1 0 0 0-3.85-1.23l.65-3.08 2.14.45a1 1 0 1 0 .13-.61l-2.39-.5a.31.31 0 0 0-.37.24l-.73 3.44a7.14 7.14 0 0 0-3.9 1.23 1.46 1.46 0 1 0-1.61 2.39 2.87 2.87 0 0 0 0 .44c0 2.24 2.61 4.06 5.83 4.06s5.83-1.82 5.83-4.06a2.87 2.87 0 0 0 0-.44 1.46 1.46 0 0 0 .74-1.33zM7.27 11a1 1 0 1 1 1 1 1 1 0 0 1-1-1zm5.81 2.75a3.84 3.84 0 0 1-2.47.77 3.84 3.84 0 0 1-2.47-.77.27.27 0 0 1 .38-.38 3.27 3.27 0 0 0 2.08.63 3.28 3.28 0 0 0 2.09-.61.28.28 0 1 1 .39.4v-.04zm-.18-1.71a1 1 0 1 1 1-1 1 1 0 0 1-1.01 1.04l.01-.04z" />
    </svg>
);

const TONES = ['read', 'und', 'keep', 'rev', 'purple', 'flame'];

function Who({ r, i }) {
    const letter = r.name.replace('/u/', '').charAt(0).toUpperCase();
    return (
        <span className={styles.who}>
            <i className={styles[`av_${TONES[i % TONES.length]}`]} aria-hidden="true">{letter}</i>
            <span>
                <b>{r.name}</b>
                <Source r={r} className={styles.whoSource} />
            </span>
        </span>
    );
}

// Where a review came from, linked when it was posted in public so anyone can
// check it: the reviewer's Reddit profile, or the site's feedback page.
export function Source({ r, className, named = false }) {
    const who = named ? <>{r.name.replace('/u/', 'u/')} </> : null;
    const note = r.translated ? `, translated from ${r.translated}` : '';
    if (r.source === 'reddit') {
        return <a href={redditProfile(r.name)} target="_blank" rel="noopener noreferrer nofollow" className={className}><RedditIcon /> {who}on Reddit</a>;
    }
    if (r.source === 'feedback') {
        return <Link href="/feedback" className={className}>{who}on our feedback page{note}</Link>;
    }
    return <small className={className}>{named ? `${r.name}, ` : ''}Hanbok learner</small>;
}

// One real review next to the part of a page it backs up, with an optional
// live number above it. Used down the home page.
export function ProofNote({ review, stat, className = '' }) {
    const letter = review.name.replace('/u/', '').charAt(0).toUpperCase();
    return (
        <figure className={`${styles.proofNote} ${className}`}>
            {stat && <p className={styles.proofNoteStat}><strong>{stat.value}</strong> {stat.label}</p>}
            <blockquote>&ldquo;{review.quote}&rdquo;</blockquote>
            <figcaption>
                <i aria-hidden="true">{letter}</i>
                <Source r={review} named />
            </figcaption>
        </figure>
    );
}

// Counts below this read as an empty site (staging's small database, or a
// failed fetch), so the tile is left out instead.
const MIN_COUNT = 100;
const count = (n) => (typeof n === 'number' && n >= MIN_COUNT ? n.toLocaleString('en-US') : null);

// Splits the reviews into columns for the scrolling wall.
const columnsOf = (items, n) => Array.from({ length: n }, (_, c) => items.filter((_, i) => i % n === c));

// Social proof: live counts from the database, then every real review on an
// endlessly scrolling wall (CSS only; it stops for reduced motion).
// `showNumbers: false` when the page already shows the counts nearby (the
// home page has its own number tiles right above). `id` lets a link jump here.
export function Reviews({ stats, showNumbers = true, id }) {
    const numbers = !showNumbers ? [] : [
        { value: count(stats?.totalSentences), label: 'sentences broken down', icon: '文' },
        { value: count(stats?.totalWords), label: 'words saved to flashcards', icon: '★' },
        { value: count(stats?.totalUsers), label: 'learner accounts', icon: '☺' },
    ].filter((n) => n.value);
    // Phones get one column with every review; wider screens get three.
    const cols = [{ items: MORE_REVIEWS, phone: true }, ...columnsOf(MORE_REVIEWS, 3).map((items) => ({ items }))];
    return (
        <section className={`${styles.section} ${styles.sectionSoft}`} aria-labelledby="reviews-title" id={id}>
            <h2 className={styles.sectionTitle} id="reviews-title">Real learners use it every day</h2>
            {numbers.length > 0 && (
                <ul className={styles.bigNumbers}>
                    {numbers.map((n) => (
                        <li key={n.label}>
                            <span aria-hidden="true">{n.icon}</span>
                            <strong>{n.value}</strong>
                            <small>{n.label}</small>
                        </li>
                    ))}
                </ul>
            )}
            <div className={styles.featuredRow}>
                {FEATURED_REVIEWS.map((r, i) => (
                    <figure key={r.name} className={styles.featured}>
                        <blockquote>{r.quote}</blockquote>
                        <figcaption><Who r={r} i={i} /></figcaption>
                    </figure>
                ))}
            </div>
            <div className={styles.wall}>
                {cols.map((col, c) => (
                    <div key={c} className={`${styles.wallCol} ${col.phone ? styles.wallPhone : styles.wallWide} ${c === 2 ? styles.wallDown : ''}`}>
                        {/* Two copies so the loop has no seam; the second is hidden from screen readers. */}
                        {[0, 1].map((copy) => (
                            <ul key={copy} className={styles.wallList} aria-hidden={copy === 1 || undefined}>
                                {col.items.map((r, i) => (
                                    <li key={r.name} className={styles.review}>
                                        <blockquote>{r.quote}</blockquote>
                                        <Who r={r} i={c + i * 3 + 1} />
                                    </li>
                                ))}
                            </ul>
                        ))}
                    </div>
                ))}
            </div>
        </section>
    );
}

export function Plans() {
    return (
        <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Free to start</h2>
            <div className={styles.plans}>
                <div className={styles.plan}>
                    <span className={styles.planName}>Free</span>
                    <strong>$0</strong>
                    <ul>
                        <li>{FREE_WEEKLY} breakdowns a week</li>
                        <li>Flashcards and song breakdowns</li>
                        <li>5 minutes of Speak a week</li>
                    </ul>
                </div>
                <div className={`${styles.plan} ${styles.planHot}`}>
                    <span className={styles.planName}>Plus</span>
                    <strong>{formatPrice(PLAN_PRICES.plus.monthly)}<small>/month</small></strong>
                    <ul>
                        <li>Unlimited breakdowns</li>
                        <li>Audio for every sentence</li>
                        <li>Tutor, grammar lessons and practice</li>
                        <li>Read text from photos</li>
                    </ul>
                    <span className={styles.planTrial}>Try it free for 7 days</span>
                </div>
            </div>
            <p className={styles.plansMore}>Or {formatPrice(PLAN_PRICES.plus.yearly)} a year. <Link href="/pricing">See every plan</Link></p>
        </section>
    );
}

// `inColumn`: sits in a page's main column (phrase pages) instead of spanning the page.
export function Faq({ items, title = 'Questions', inColumn = false }) {
    return (
        <section className={inColumn ? styles.phraseSection : styles.section}>
            <h2 className={inColumn ? styles.phraseH2 : styles.sectionTitle} id="faq">{title}</h2>
            <div className={styles.faq}>
                {items.map(({ q, a }) => (
                    <details key={q} className={styles.faqItem}>
                        <summary>{q}</summary>
                        <p>{a}</p>
                    </details>
                ))}
            </div>
        </section>
    );
}

export function FinalCta({ title, children, source }) {
    return (
        <section className={styles.final}>
            <div className={styles.finalCast} aria-hidden="true">
                <Mascot pose="celebrate" size={104} label="" />
                <Tiger pose="celebrate" size={104} label="" />
            </div>
            <h2>{title}</h2>
            {children}
            <SignUpLine source={source} />
        </section>
    );
}
