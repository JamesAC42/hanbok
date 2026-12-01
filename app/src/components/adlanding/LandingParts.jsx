import Link from 'next/link';
import Mascot from '@/components/Mascot';
import Tiger from '@/components/Tiger';
import { REVIEWS } from '@/lib/reviews';
import SignUpLine from '@/components/adlanding/SignUpLine';
import styles from '@/styles/pages/adlanding.module.scss';

// Building blocks shared by the ad landing pages (the sentence analyzer pages
// and the phrase pages). Server components: everything here is in the HTML.

const fmt = (n) => (typeof n === 'number' && n > 0 ? n.toLocaleString('en-US') : null);

export function Hero({ eyebrow, title, sub, children, art, mascot = 'teach' }) {
    return (
        <section className={styles.hero}>
            <div className={styles.heroBand}>
                <div className={styles.heroInner}>
                    {eyebrow && <span className={styles.eyebrow}>{eyebrow}</span>}
                    {title}
                    {sub && <p className={styles.heroSub}>{sub}</p>}
                </div>
                {art && <div className={styles.heroArt} aria-hidden="true">{art}</div>}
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

export function Reviews() {
    return (
        <section className={`${styles.section} ${styles.sectionSoft}`}>
            <h2 className={styles.sectionTitle}>What learners say</h2>
            <ul className={styles.reviews}>
                {REVIEWS.map((r) => (
                    <li key={r.name} className={styles.review}>
                        <blockquote>{r.quote}</blockquote>
                        <span>{r.name}</span>
                    </li>
                ))}
            </ul>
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
                        <li>5 breakdowns a week</li>
                        <li>Flashcards and song breakdowns</li>
                        <li>5 minutes of Speak a week</li>
                    </ul>
                </div>
                <div className={`${styles.plan} ${styles.planHot}`}>
                    <span className={styles.planName}>Plus</span>
                    <strong>$10<small>/month</small></strong>
                    <ul>
                        <li>Unlimited breakdowns</li>
                        <li>Audio for every sentence</li>
                        <li>Tutor, grammar lessons and practice</li>
                        <li>Read text from photos</li>
                    </ul>
                    <span className={styles.planTrial}>Try it free for 7 days</span>
                </div>
            </div>
            <p className={styles.plansMore}>Or $99 a year. <Link href="/pricing">See every plan</Link></p>
        </section>
    );
}

export function Faq({ items, title = 'Questions' }) {
    return (
        <section className={styles.section}>
            <h2 className={styles.sectionTitle} id="faq">{title}</h2>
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
