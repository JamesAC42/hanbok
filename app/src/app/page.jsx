import Link from 'next/link';
import styles from '@/styles/pages/landing.module.scss';
import ContentPage from '@/components/ContentPage';
import Footer from '@/components/Footer';
import Mascot from '@/components/Mascot';
import Tiger from '@/components/Tiger';
import HeroDemo from '@/components/landing/HeroDemo';
import HeroTry from '@/components/landing/HeroTry';
import HeroArt from '@/components/landing/HeroArt';
import PromoVideo from '@/components/landing/PromoVideo';
import FounderNote from '@/components/landing/FounderNote';
import SignedInRedirect from '@/components/landing/SignedInRedirect';
import { Cast, SpeakSpotlight, NewFeatures } from '@/components/landing/Showcase';
import { apiGet, JsonLd } from '@/lib/seo';
import { getSaleOffer } from '@/lib/saleOffer';
import { HOME_DESCRIPTION, homeJsonLd } from '@/lib/structuredData';
import { ASHTON_REVIEW, HERO_REVIEW, ONE_SITE_REVIEW, OWN_INTERESTS_REVIEW, redditProfile } from '@/lib/reviews';
import { ProofNote, Reviews, RedditIcon } from '@/components/adlanding/LandingParts';
import { FREE_WEEKLY } from '@/lib/freePlan';
import { PLAN_PRICES, BASIC_FOR_SALE, formatPrice, perMonthPrice } from '@/lib/plans';

export const metadata = {
    // absolute: the landing title shouldn't get the "| Hanbok" suffix
    title: { absolute: 'Hanbok: Learn Korean, Japanese & Chinese from Real Sentences' },
    description: HOME_DESCRIPTION,
    alternates: { canonical: '/' },
};

// Numbers and songs refresh every so often; the rest of the page is static.
export const revalidate = 900;

const LOOP = [
    {
        key: 'read', n: 1, title: 'Read', color: 'read',
        text: 'Paste a lyric, a text from a friend, a line from a drama. Or snap a photo of a menu.',
    },
    {
        key: 'und', n: 2, title: 'Understand', color: 'und',
        text: 'Every word gets its meaning, reading and role, plus the grammar that holds the sentence together.',
    },
    {
        key: 'keep', n: 3, title: 'Keep', color: 'keep',
        text: 'Save the words you want to remember. Each card keeps the sentence you found it in.',
    },
    {
        key: 'rev', n: 4, title: 'Review', color: 'rev',
        text: 'A few minutes of flashcards a day. Hanbok brings each word back right before you forget it.',
    },
];

const FEATURES = [
    { key: 'lyrics', color: 'pink', icon: '♪', title: 'Song lyrics', text: 'K-pop, J-pop and anime songs broken down line by line, ready to sing along to.', href: '/lyrics', cta: 'Browse songs' },
    { key: 'tutor', color: 'flame', tiger: true, title: 'Horangi, your tutor', text: 'Stuck on a sentence? Ask the tutor why, get more examples, or practice a conversation.', href: '/analyze', cta: 'Try a sentence first' },
    { key: 'photo', color: 'read', icon: '◎', title: 'Photo to text', text: 'Point your camera at a sign, a menu or a screenshot and Hanbok reads the text for you.', href: '/analyze', cta: 'Try it' },
    { key: 'audio', color: 'und', icon: '▶', title: 'Native audio', text: 'Hear any sentence read aloud, then slow it down to catch every sound.', href: '/analyze', cta: 'Listen' },
    { key: 'hangeul', color: 'freeze', icon: '가', title: 'Start from zero', text: 'New to Korean? Learn Hangeul with short lessons, one group of letters at a time.', href: '/hangeul', cta: 'Learn Hangeul' },
    { key: 'typing', color: 'purple', icon: '⌨', title: 'Typing practice', text: 'Learn the Korean keyboard with drills, from single letters up to whole paragraphs.', href: '/typing', cta: 'Start typing' },
];

const FAQ = [
    {
        q: 'Is Hanbok free?',
        a: `Yes. A free account breaks down ${FREE_WEEKLY} sentences a week and includes flashcards, song lyrics and 5 minutes of Speak a week. New accounts can also try Plus free for 7 days. Plus is ${formatPrice(PLAN_PRICES.plus.monthly)} a month or ${formatPrice(PLAN_PRICES.plus.yearly)} a year for unlimited sentences.`,
    },
    {
        q: 'Which languages can I learn?',
        a: 'Korean, Japanese and Chinese are where Hanbok shines, and it also breaks down Spanish, French, German, Italian, Dutch, Russian, Turkish, Hindi, Indonesian, Vietnamese and English.',
    },
    {
        q: "I'm a total beginner. Is it for me?",
        a: 'Yes. Start with the Hangeul lessons and the Learn articles, then paste short sentences. Every word comes with its reading, so you never have to guess how to say it.',
    },
    {
        q: 'What is Speak?',
        a: 'Speak is live voice practice. You pick an everyday scene, like ordering at a café or taking a taxi, and talk it through out loud with Horang or Sora. It can tell you what to say next, and you can ask for help in English anytime. It is in beta: free accounts get 5 minutes a week and Plus 120 minutes a month.',
    },
    {
        q: 'Is there a browser extension?',
        a: 'Yes. Hanbok for Chrome breaks down any sentence you select on a web page, saves new words to your deck and highlights the words you already know as you read.',
    },
    {
        q: 'Do I need an account?',
        a: 'No. You can try the analyzer right away. A free account lets you save words, build flashcards and keep your history.',
    },
    {
        q: 'Does it work on my phone?',
        a: 'Yes. Hanbok works in any browser on phones, tablets and computers. Nothing to install.',
    },
];

const GENRE_COLORS = { kpop: 'pink', jpop: 'purple', anime: 'flame', other: 'read' };
const GENRE_LABELS = { kpop: 'K-pop', jpop: 'J-pop', anime: 'Anime', other: 'Song' };

// The video's thumbnail stands in for album art. /api/lyrics sends the bare
// 11-character video id; older songs may still carry a full YouTube link.
const youtubeId = (url) => {
    if (typeof url !== 'string') return null;
    if (/^[\w-]{11}$/.test(url.trim())) return url.trim();
    return url.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([\w-]{11})/)?.[1] || null;
};

const fmt = (n) => (typeof n === 'number' ? n.toLocaleString('en-US') : null);

// "1,900+" from 1,934: rounded down so the claim stays true as written.
// Null for a count that didn't load or is too small to say out loud.
const atLeast = (n, step) => (typeof n === 'number' && n >= step ? `${(Math.floor(n / step) * step).toLocaleString('en-US')}+` : null);

// Initials of real reviewers (lib/reviews.js), for the little row of faces:
// Brief_Brush_8680, Toni, Ashton, Kiolvor and Sergio.
const FACES = [
    { letter: 'B', tone: 'read' },
    { letter: 'T', tone: 'und' },
    { letter: 'A', tone: 'keep' },
    { letter: 'K', tone: 'rev' },
    { letter: 'S', tone: 'purple' },
];

const Faces = () => (
    <span className={styles.heroFaces} aria-hidden="true">
        {FACES.map((f) => <i key={f.letter} className={styles[`face_${f.tone}`]}>{f.letter}</i>)}
    </span>
);

// Right under the paste box, so trust is on the first screen: how many
// learners use Hanbok (live count) and one real review, linked to its author.
function HeroProof({ stats }) {
    const learners = atLeast(stats?.totalUsers, 100);
    const sentences = atLeast(stats?.totalSentences, 1000);
    return (
        <div className={styles.heroProof}>
            {learners && (
                <div className={styles.heroProofRow}>
                    <Faces />
                    <p className={styles.heroProofCount}>
                        <strong>{learners} learners</strong>
                        {sentences && <> · <strong>{sentences}</strong> sentences broken down</>}
                    </p>
                </div>
            )}
            <p className={styles.heroProofQuote}>
                &ldquo;{HERO_REVIEW.quote}&rdquo;{' '}
                <a href={redditProfile(HERO_REVIEW.name)} target="_blank" rel="noopener noreferrer nofollow">
                    <RedditIcon /> {HERO_REVIEW.name.replace('/', '')} on Reddit
                </a>
            </p>
        </div>
    );
}

export default async function Home() {
    const [statsRes, lyricsRes, saleOffer] = await Promise.all([
        apiGet('/api/stats', { revalidate, freshAfterDeploy: true }),
        apiGet('/api/lyrics', { revalidate, freshAfterDeploy: true }),
        getSaleOffer(revalidate),
    ]);
    const stats = statsRes?.success ? statsRes.stats : null;
    const songs = (lyricsRes?.lyrics || [])
        .slice()
        .sort((a, b) => (b.viewCount || 0) - (a.viewCount || 0))
        .slice(0, 6);
    const learners = atLeast(stats?.totalUsers, 100);
    const wordsSaved = atLeast(stats?.totalWords, 100);
    const songViews = atLeast((lyricsRes?.lyrics || []).reduce((sum, song) => sum + (song.viewCount || 0), 0), 1000);
    // Only real numbers: an item whose count didn't load is left out.
    const PROOF = [
        { value: fmt(stats?.totalSentences), label: 'sentences broken down' },
        { value: fmt(stats?.totalUsers), label: 'learners' },
        { value: '14', label: 'languages' },
        { value: lyricsRes?.lyrics?.length ? fmt(lyricsRes.lyrics.length) : null, label: 'songs broken down line by line' },
    ];

    return (
        <ContentPage sale={saleOffer}>
            <SignedInRedirect />
            <JsonLd data={homeJsonLd(FAQ)} />

            <main className={styles.landing}>
                {/* ---------- Hero ---------- */}
                <div className={styles.heroStage}>
                <HeroArt />
                <section className={styles.hero}>
                    <div className={styles.heroCopy}>
                        <span className={styles.eyebrow}>Free to try · no account needed</span>
                        <h1 className={styles.heroTitle}>
                            Understand any <span className={styles.hlRead}>Korean</span> sentence, word by word.
                        </h1>
                        <p className={styles.heroSub}>
                            Paste a line from a song, a drama or a text message. Hanbok explains every word and the grammar
                            behind it, then turns the words you want into flashcards. Japanese and Chinese too.
                        </p>
                        <HeroTry />
                        <HeroProof stats={stats} />
                        <p className={styles.heroLogin}>
                            Already learning with us? <Link href="/login">Log in</Link>
                        </p>
                    </div>
                    <div className={styles.heroVisual}>
                        <Mascot pose="teach" size={128} label="Kkachi the magpie pointing at the example" className={styles.heroMascot} motion="bob" />
                        <HeroDemo />
                    </div>
                </section>
                </div>

                {/* ---------- Proof ---------- */}
                <section className={styles.proof} aria-label="Hanbok in numbers">
                    {PROOF.filter((item) => item.value).map((item) => (
                        <div key={item.label} className={styles.proofItem}>
                            <strong>{item.value}</strong>
                            <span>{item.label}</span>
                        </div>
                    ))}
                </section>

                {/* ---------- Reviews ---------- */}
                {/* Real learners, right after the first screen: every review word
                    for word, with where it came from (lib/reviews.js). */}
                <Reviews stats={stats} showNumbers={false} id="reviews" />

                {/* ---------- The loop ---------- */}
                <section className={styles.section} id="how-it-works">
                    <header className={styles.sectionHead}>
                        <span className={styles.kicker}>How it works</span>
                        <h2>One sentence becomes a lesson</h2>
                        <p>Four steps, the same every time. Hanbok shows you where you are and what to do next.</p>
                    </header>
                    <ol className={styles.loop}>
                        {LOOP.map((step) => (
                            <li key={step.key} className={`${styles.loopStep} ${styles[`stage_${step.color}`]}`}>
                                <div className={styles.loopBadge} aria-hidden="true">{step.n}</div>
                                <div className={styles.loopCard}>
                                    <LoopVignette step={step.key} />
                                    <h3>{step.title}</h3>
                                    <p>{step.text}</p>
                                </div>
                            </li>
                        ))}
                    </ol>
                    <ProofNote
                        review={OWN_INTERESTS_REVIEW}
                        stat={wordsSaved && { value: wordsSaved, label: 'words saved to flashcards' }}
                    />
                    <PromoVideo />
                </section>

                {/* ---------- Why I built it ---------- */}
                <FounderNote />

                {/* ---------- Speak ---------- */}
                <section className={`${styles.section} ${styles.speakBand}`} id="speak">
                    <SpeakSpotlight />
                </section>

                {/* ---------- The cast ---------- */}
                <section className={`${styles.section} ${styles.sectionSoft}`} id="meet-the-cast">
                    <header className={styles.sectionHead}>
                        <span className={styles.kicker}>Meet the cast</span>
                        <h2>You won&apos;t be studying alone</h2>
                        <p>Four characters show you around Hanbok. You&apos;ll meet them in your breakdowns, your lessons and in Speak.</p>
                    </header>
                    <Cast />
                </section>

                {/* ---------- New features ---------- */}
                <section className={styles.section} id="whats-new">
                    <header className={styles.sectionHead}>
                        <span className={styles.kicker}>New in Hanbok</span>
                        <h2>More ways to read, keep and practice</h2>
                        <p>Hanbok keeps growing. Here&apos;s what landed in the last few weeks.</p>
                    </header>
                    <NewFeatures />
                    <div className={styles.center}>
                        <Link href="/updates" className={styles.ghostButton}>See everything that&apos;s new</Link>
                    </div>
                </section>

                {/* ---------- Features ---------- */}
                <section className={`${styles.section} ${styles.sectionSoft}`}>
                    <header className={styles.sectionHead}>
                        <span className={styles.kicker}>And everything else</span>
                        <h2>From your first <span lang="ko">안녕</span> to full song lyrics</h2>
                    </header>
                    <div className={styles.features}>
                        {FEATURES.map((f) => (
                            <article key={f.key} className={`${styles.feature} ${styles[`tone_${f.color}`]}`}>
                                <div className={styles.featureIcon} aria-hidden="true">
                                    {f.tiger ? <Tiger pose="head" size={44} label="" /> : <span lang={f.key === 'hangeul' ? 'ko' : undefined}>{f.icon}</span>}
                                </div>
                                <h3>{f.title}</h3>
                                <p>{f.text}</p>
                                <Link href={f.href} className={styles.featureLink}>{f.cta} →</Link>
                            </article>
                        ))}
                    </div>
                    <ProofNote review={ONE_SITE_REVIEW} />
                </section>

                {/* ---------- Songs ---------- */}
                {songs.length > 0 && (
                    <section className={styles.section}>
                        <div className={styles.songsHead}>
                            <header className={styles.sectionHead}>
                                <span className={styles.kicker}>Learn with music</span>
                                <h2>Study the songs you already love</h2>
                                <p>Every line translated and broken down, so you know exactly what you&apos;re singing.</p>
                                {songViews && <p className={styles.songViews}>Song pages opened <strong>{songViews}</strong> times</p>}
                            </header>
                            <Mascot pose="speak" size={110} label="Kkachi singing" className={styles.songsMascot} />
                        </div>
                        <ul className={styles.songs}>
                            {songs.map((song) => (
                                <li key={song.lyricId}>
                                    <Link href={`/lyrics/${song.lyricId}`} className={`${styles.song} ${styles[`tone_${GENRE_COLORS[song.genre] || 'read'}`]}`}>
                                        <span className={styles.songArt} aria-hidden="true"
                                            style={youtubeId(song.youtubeUrl) ? { backgroundImage: `url(https://i.ytimg.com/vi/${youtubeId(song.youtubeUrl)}/mqdefault.jpg)` } : undefined}>♪</span>
                                        <span className={styles.songText}>
                                            <strong lang={song.language}>{song.title}</strong>
                                            <span>{[song.artist, song.anime].filter(Boolean).join(' · ')}</span>
                                        </span>
                                        <span className={styles.songGenre}>{GENRE_LABELS[song.genre] || 'Song'}</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                        <div className={styles.center}>
                            <Link href="/lyrics" className={styles.ghostButton}>See all songs</Link>
                        </div>
                    </section>
                )}

                {/* ---------- Pricing teaser ---------- */}
                <section className={`${styles.section} ${styles.sectionSoft}`}>
                    <header className={styles.sectionHead}>
                        <span className={styles.kicker}>Pricing</span>
                        <h2>Start free. Upgrade when you&apos;re hooked.</h2>
                        <p>The free plan is a real plan, not a trial. New accounts can try Plus free for 7 days.</p>
                    </header>
                    <div className={`${styles.planCards} ${BASIC_FOR_SALE ? '' : styles.planCardsTwo}`}>
                        <div className={styles.planCard}>
                            <span className={styles.planName}>Free</span>
                            <strong>$0</strong>
                            <ul>
                                <li>{FREE_WEEKLY} sentences a week</li>
                                <li>Flashcards, song lyrics and phrases</li>
                                <li>5 minutes of Speak a week</li>
                            </ul>
                        </div>
                        {BASIC_FOR_SALE && (
                        <div className={styles.planCard}>
                            <span className={styles.planName}>Basic</span>
                            <strong>$4<small>/month</small></strong>
                            <ul>
                                <li>Unlimited sentences and saved words</li>
                                <li>Read up to 5,000 characters at once</li>
                                <li>50 tutor chats and 60 Speak minutes a month</li>
                            </ul>
                        </div>
                        )}
                        <div className={`${styles.planCard} ${styles.planCardHot}`}>
                            <span className={styles.planName}>Plus</span>
                            <strong>{formatPrice(PLAN_PRICES.plus.monthly)}<small>/month</small></strong>
                            <ul>
                                <li>Everything unlimited, plus audio and photo text</li>
                                <li>Unlimited grammar lessons and practice</li>
                                <li>120 Speak minutes a month</li>
                            </ul>
                            <span className={styles.planTrial}>Free for your first 7 days. Or {formatPrice(PLAN_PRICES.plus.yearly)} a year.</span>
                        </div>
                    </div>
                    <ProofNote review={ASHTON_REVIEW} />
                    <div className={styles.center}>
                        <Link href="/pricing" className={styles.ghostButton}>Compare plans</Link>
                    </div>
                </section>

                {/* ---------- FAQ ---------- */}
                <section className={styles.section}>
                    <header className={styles.sectionHead}>
                        <span className={styles.kicker}>Questions</span>
                        <h2>Good to know</h2>
                    </header>
                    <div className={styles.faq}>
                        {FAQ.map((f) => (
                            <details key={f.q} className={styles.faqItem}>
                                <summary>{f.q}</summary>
                                <p>{f.a}</p>
                            </details>
                        ))}
                    </div>
                </section>

                {/* ---------- Final call ---------- */}
                <section className={styles.final}>
                    <div className={styles.finalCast} aria-hidden="true">
                        <Mascot pose="celebrate" size={150} label="" motion="bob" />
                        <Tiger pose="wave" size={150} label="" />
                    </div>
                    <h2>Your first sentence is one paste away.</h2>
                    <p>No account, no credit card. Paste something you want to read and see what happens.</p>
                    <Link href="/analyze" className={styles.bigButton} data-cta="footer">Start reading for free</Link>
                    {learners && (
                        <div className={styles.finalProof}>
                            <Faces />
                            <p>Join <strong>{learners} learners</strong></p>
                        </div>
                    )}
                </section>
            </main>
            <Footer />
        </ContentPage>
    );
}

// Small drawings of each step, built from the same pieces as the app.
function LoopVignette({ step }) {
    if (step === 'read') {
        return (
            <div className={styles.vignette} aria-hidden="true">
                <div className={styles.vInput}>
                    <span lang="ko">너무 보고 싶었어</span>
                    <i className={styles.vCaret} />
                </div>
                <div className={styles.vRow}>
                    <span className={styles.vPill}>📷 Photo</span>
                    <span className={`${styles.vPill} ${styles.vPillSolid}`}>Break it down</span>
                </div>
            </div>
        );
    }
    if (step === 'und') {
        return (
            <div className={styles.vignette} aria-hidden="true">
                <div className={styles.vChips} lang="ko">
                    <span className={styles.vChipA}>너무</span>
                    <span className={styles.vChipB}>보고</span>
                    <span className={styles.vChipC}>싶었어</span>
                </div>
                <div className={styles.vGrammar}><b lang="ko">보고 싶다</b> to miss (lit. want to see)</div>
                <div className={styles.vTranslation}>I missed you so much.</div>
            </div>
        );
    }
    if (step === 'keep') {
        return (
            <div className={styles.vignette} aria-hidden="true">
                <div className={styles.vWord}><span lang="ko">보다</span><em>to see</em><b className={styles.vCheck}>✓</b></div>
                <div className={styles.vWord}><span lang="ko">너무</span><em>so, too</em><b className={styles.vCheck}>✓</b></div>
                <div className={styles.vWord}><span lang="ko">싶다</span><em>want to</em><b className={styles.vPlus}>+</b></div>
            </div>
        );
    }
    return (
        <div className={styles.vignette} aria-hidden="true">
            <div className={styles.vCard}>
                <span lang="ko">보고 싶다</span>
                <small>to miss someone</small>
            </div>
            <div className={styles.vRow}>
                <span className={`${styles.vPill} ${styles.vAgain}`}>Again</span>
                <span className={`${styles.vPill} ${styles.vGood}`}>Got it</span>
                <span className={styles.vStreak}>🔥 12</span>
            </div>
        </div>
    );
}
