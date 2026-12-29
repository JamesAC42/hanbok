import styles from '@/styles/pages/landing.module.scss';

// James's own story, in the words they approved (Dec 2026). Don't add to it
// or change what it says without asking them.
const WORDS = [
    { text: '같이', meaning: 'together', color: 'purple' },
    { text: '한국어', meaning: 'Korean', color: 'read' },
    { text: '공부하자', meaning: "let's study", color: 'flame' },
];

const FounderNote = () => (
    <section className={styles.founder} id="why-hanbok" aria-labelledby="why-hanbok-title">
        {/* An <img> rather than a CSS background, so it only loads when someone scrolls near it. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/landing/hero-village.webp" alt="" width={1536} height={1024} loading="lazy" decoding="async" className={styles.founderArt} />
        <div className={styles.founderInner}>
            <div className={styles.founderCopy}>
                <h2 id="why-hanbok-title">Why I built Hanbok</h2>
                <p>
                    I&apos;m Korean, but English is my first language. My wife and I are learning Korean together so we
                    can teach it to our kids.
                </p>
                <p>
                    She wanted an easy way to see every part of a sentence laid out and explained, so in February 2025 I
                    built Hanbok to help her study. Learners on r/Korean picked it up, and I&apos;ve been improving it
                    ever since.
                </p>
                <div className={styles.founderSign}>
                    {/* The original is only 200px wide, so keep the circle at 72px or it turns soft on phones. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/images/landing/james.webp" alt="James, creator of Hanbok" width={200} height={200} loading="lazy" decoding="async" />
                    <p>
                        <strong>James</strong>
                        <span>creator of Hanbok</span>
                    </p>
                </div>
            </div>
            {/* "Let's study Korean together", laid out the way she wanted. */}
            <figure className={styles.founderCard}>
                <ul>
                    {WORDS.map((w) => (
                        <li key={w.text} className={styles[`tone_${w.color}`]}>
                            <b lang="ko">{w.text}</b>
                            <span>{w.meaning}</span>
                        </li>
                    ))}
                </ul>
                <figcaption>Let&apos;s study Korean together.</figcaption>
            </figure>
        </div>
    </section>
);

export default FounderNote;
