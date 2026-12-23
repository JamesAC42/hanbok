'use client';
import { useEffect, useRef, useState } from 'react';
import { speakEvent } from '@/lib/speakEvents';
import { composeEvent } from '@/lib/composeEvents';
import { useComposeNew } from '@/lib/composeNew';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import useCardsToday from '@/hooks/useCardsToday';
import useProgress from '@/hooks/useProgress';
import Mascot from '@/components/Mascot';
import Tiger from '@/components/Tiger';
import QuotaDisplay from '@/components/QuotaDisplay';
import DailySentenceCard from '@/components/home/DailySentenceCard';
import { PlanSetupCard, TodayLinesCard, usePlanCard } from '@/components/home/PlanCards';
import { WeekStrip, ActivityHeatmap, TrendChart } from '@/components/home/ActivityCharts';
import { Fa6SolidParagraph } from '@/components/icons/Paragraph';
import { MaterialSymbolsEditNoteRounded } from '@/components/icons/EditNote';
import { stagesToday } from '@/lib/todayLoop';
import { CHROME_EXTENSION_URL, isDesktopChrome, useExtensionInstalled } from '@/lib/extension';
import styles from '@/styles/home/dashboardhome.module.scss';
import { sentenceHref } from '@/lib/sentenceLink';
import { track } from '@/lib/analytics';
import AndroidTestCard from '@/components/home/AndroidTestCard';

const SECONDS_PER_CARD = 8;

// Korean wraps at spaces (not mid-word) in the recent list.
const HANGUL = /[\uAC00-\uD7A3]/;

const greetingFor = (date) => {
    const hour = date.getHours();
    if (hour < 5) return 'Up late';
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
};

const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

const useRecentWork = (enabled) => {
    const [items, setItems] = useState(null);
    useEffect(() => {
        if (!enabled) return;
        let cancelled = false;
        fetch('/api/user/history?page=1&limit=4')
            .then(res => (res.ok ? res.json() : null))
            .then(data => {
                if (!cancelled) setItems(data?.success ? data.items : []);
            })
            .catch(() => { if (!cancelled) setItems([]); });
        return () => { cancelled = true; };
    }, [enabled]);
    return items;
};

// Saved grammar counts for the Review stop and the grammar card.
const useGrammarSummary = (enabled) => {
    const [summary, setSummary] = useState(null);
    useEffect(() => {
        if (!enabled) return;
        let cancelled = false;
        fetch('/api/grammar/summary')
            .then(res => (res.ok ? res.json() : null))
            .then(data => { if (!cancelled && data?.success) setSummary(data); })
            .catch(() => {});
        return () => { cancelled = true; };
    }, [enabled]);
    return summary;
};

// Calls, minutes and scenes from Speak.
const useSpeakStats = (enabled) => {
    const [stats, setStats] = useState(null);
    useEffect(() => {
        if (!enabled) return;
        let cancelled = false;
        fetch('/api/speak/stats')
            .then(res => (res.ok ? res.json() : null))
            .then(data => { if (!cancelled && data?.success) setStats(data); })
            .catch(() => {});
        return () => { cancelled = true; };
    }, [enabled]);
    return stats;
};

// This week's Compose practice, what is left to grade, and whether they ever tried it.
const useComposeStats = (enabled, language, nativeLanguage) => {
    const [stats, setStats] = useState(null);
    useEffect(() => {
        if (!enabled) return;
        let cancelled = false;
        fetch(`/api/compose?language=${encodeURIComponent(language || 'ko')}&nativeLanguage=${encodeURIComponent(nativeLanguage || 'en')}`, { credentials: 'include' })
            .then(res => (res.ok ? res.json() : null))
            .then(data => { if (!cancelled && data?.success && data.allowance) setStats(data); })
            .catch(() => {});
        return () => { cancelled = true; };
    }, [enabled, language, nativeLanguage]);
    return stats;
};

const minutesOf = (seconds) => Math.round((seconds || 0) / 60);

// New accounts land here with nothing read yet, and many leave without ever
// trying a breakdown (8 of 19 signups in one week). This card puts one tap
// between them and their first breakdown. It disappears once they've read
// anything.
const FIRST_SENTENCES = {
    ko: [
        { text: '보고 싶어요', label: 'I miss you' },
        { text: '오늘 날씨가 너무 좋네요', label: 'The weather is so nice today' },
        { text: '우리 그냥 썸이야', label: "We're just in the flirting stage" },
    ],
    ja: [
        { text: '今日はいい天気ですね', label: 'Nice weather today' },
        { text: 'また会いたいです', label: 'I want to see you again' },
        { text: 'これは何ですか', label: 'What is this?' },
    ],
    zh: [
        { text: '你吃饭了吗？', label: 'Have you eaten?' },
        { text: '我很想你', label: 'I miss you a lot' },
        { text: '今天天气很好', label: 'The weather is nice today' },
    ],
};

const FirstBreakdownCard = ({ onOwnSentence, trialDays }) => {
    const router = useRouter();
    const { language } = useLanguage();
    const examples = FIRST_SENTENCES[language] || FIRST_SENTENCES.ko;

    const go = (text, i) => {
        try {
            localStorage.setItem('pendingAnalysis', text);
            localStorage.setItem('pendingAnalysisRun', '1');
        } catch { /* private mode: the analyzer just opens empty */ }
        track('first_breakdown_pick', { index: i, language: language || 'ko' });
        router.push('/analyze');
    };

    return (
        <section className={`${styles.card} ${styles.firstBreakdown}`} aria-labelledby="first-breakdown-heading">
            <div className={styles.firstBreakdownHead}>
                <Mascot pose="point" size={72} />
                <div>
                    <h2 id="first-breakdown-heading" className={styles.cardTitle}>Start with your first breakdown</h2>
                    <p className={styles.muted}>Tap a sentence and see every word and grammar point explained. It takes five seconds.</p>
                    {trialDays > 0 && (
                        <p className={styles.firstBreakdownTrial}>Your first breakdown also unlocks {trialDays} days of Plus, free. No card needed.</p>
                    )}
                </div>
            </div>
            <div className={styles.firstBreakdownOptions}>
                {examples.map((ex, i) => (
                    <button key={ex.text} type="button" className={styles.firstBreakdownOption} onClick={() => go(ex.text, i)}>
                        <strong>{ex.text}</strong>
                        <span>{ex.label}</span>
                    </button>
                ))}
            </div>
            <button type="button" className={styles.firstBreakdownOwn} onClick={onOwnSentence}>
                Or paste your own sentence
            </button>
        </section>
    );
};

const QuickInput = ({ inputRef }) => {
    const router = useRouter();
    const { t, language, supportedLanguages } = useLanguage();
    const [text, setText] = useState('');
    const languageName = t(`languages.${supportedLanguages[language]}`);

    const submit = (e) => {
        e.preventDefault();
        const value = text.trim();
        if (!value) return;
        // The analyze page picks this up and fills its input.
        localStorage.setItem('pendingAnalysis', value);
        router.push('/analyze');
    };

    return (
        <form className={`${styles.card} ${styles.quickInput}`} onSubmit={submit}>
            <label htmlFor="home-quick-input" className={styles.cardTitle}>Read something new</label>
            <textarea
                id="home-quick-input"
                ref={inputRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) submit(e);
                }}
                rows={2}
                placeholder={`Paste a ${languageName} sentence you want to understand…`}
            />
            <div className={styles.quickInputBar}>
                <div className={styles.quickInputLinks}>
                    <Link href="/extended-text"><Fa6SolidParagraph /> A whole paragraph</Link>
                    <Link href="/analyze">From a photo</Link>
                </div>
                <button type="submit" className={`${styles.pressButton} ${styles.press_read}`} disabled={!text.trim()}>Analyze</button>
            </div>
        </form>
    );
};

const ICONS = {
    read: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 5.5C3 4.7 3.7 4 4.5 4H10a2 2 0 0 1 2 2v13a2.5 2.5 0 0 0-2.5-2H4.5A1.5 1.5 0 0 1 3 15.5zM21 5.5c0-.8-.7-1.5-1.5-1.5H14a2 2 0 0 0-2 2v13a2.5 2.5 0 0 1 2.5-2h5a1.5 1.5 0 0 0 1.5-1.5z"/></svg>,
    understand: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" strokeWidth="3"/><path d="M15 15l5 5" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round"/></svg>,
    keep: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1z"/><path d="M12 7v6M9 10h6" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity=".9"/></svg>,
    review: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="13" height="15" rx="2.5" fill="currentColor" opacity=".55"/><rect x="8" y="3" width="13" height="15" rx="2.5" fill="currentColor"/></svg>,
    check: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"/></svg>,
    flame: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.6 2.2c.4 3.1-1.3 4.6-2.8 6.1C8.4 9.7 7 11.2 7 13.9a5 5 0 0 0 10 0c0-1.7-.6-3-1.4-4.1-.2 1.2-.8 2-1.7 2.4.5-3.6-.6-7.4-1.3-10z"/></svg>,
};

const MILESTONES = [10, 25, 50, 100, 150, 200, 300, 400, 500, 750, 1000, 1500, 2000, 3000, 5000, 7500, 10000];

const nextMilestone = (n) => MILESTONES.find(m => m > n) || Math.ceil((n + 1) / 5000) * 5000;

// Today's loop: which stops are done and where the learner is now.
const useTodayPath = ({ progress, cardsToday, recent, grammarDue = 0 }) => {
    const [local, setLocal] = useState({});
    useEffect(() => { setLocal(stagesToday()); }, []);

    const today = progress?.days?.[progress.days.length - 1];
    const lastSentence = recent?.find(item => item.type === 'sentence');
    const lastSentenceHref = lastSentence ? sentenceHref(lastSentence) : '/analyze';
    const read = !!today?.analyzed;
    const minutes = Math.max(1, Math.round((cardsToday * SECONDS_PER_CARD) / 60));
    // Grammar cards sit in the same decks, so they are part of cardsToday.
    const grammarToday = Math.min(grammarDue, cardsToday);
    const wordsToday = cardsToday - grammarToday;

    const stops = [
        {
            key: 'read',
            name: 'Read',
            caption: read ? 'You read something today' : 'Paste a sentence',
            done: read,
            href: '/analyze',
            next: {
                title: 'Read something new',
                detail: 'Paste a sentence you want to understand: a lyric, a caption, a line from a show.',
                action: 'Paste a sentence',
                focusInput: true,
            },
        },
        {
            key: 'understand',
            name: 'Understand',
            caption: 'Tap the words',
            done: !!local.understand || (read && !!today?.wordsSaved),
            href: lastSentenceHref,
            next: {
                title: 'Study your sentence',
                detail: 'Open it and tap each word to see what it means and how it is built.',
                action: lastSentence ? 'Open my sentence' : 'Open the analyzer',
                href: lastSentenceHref,
            },
        },
        {
            key: 'keep',
            name: 'Keep',
            caption: today?.wordsSaved ? `${plural(today.wordsSaved, 'word')} saved` : 'Save new words',
            done: !!today?.wordsSaved,
            href: lastSentenceHref,
            next: {
                title: 'Keep the new words',
                detail: 'Save the words you want to remember. They turn into flashcards for you.',
                action: lastSentence ? 'Save words' : 'Open the analyzer',
                href: lastSentenceHref,
            },
        },
        {
            key: 'review',
            name: 'Review',
            caption: !cardsToday ? 'All caught up'
                : !grammarToday ? `${plural(cardsToday, 'card')} waiting`
                : wordsToday ? `${plural(wordsToday, 'word')} · ${grammarToday} grammar`
                : `${plural(grammarToday, 'grammar point')}`,
            done: cardsToday === 0,
            href: '/cards',
            badge: cardsToday,
            next: {
                title: `Review ${plural(cardsToday, 'card')}`,
                detail: grammarToday
                    ? `About ${plural(minutes, 'minute')}. ${wordsToday ? `Your words and ${plural(grammarToday, 'grammar point')}` : `Your ${plural(grammarToday, 'grammar point')}`} come back right before you would forget them.`
                    : `About ${plural(minutes, 'minute')}. Each word comes back right before you would forget it.`,
                action: 'Start review',
                href: '/cards',
            },
        },
    ];
    const hereIndex = stops.findIndex(stop => !stop.done);
    return { stops, hereIndex, cardsToday, minutes };
};

const DayPath = ({ path, streak, onFocusInput }) => {
    const { stops, hereIndex, cardsToday, minutes } = path;
    const here = hereIndex === -1 ? null : stops[hereIndex];
    // Review is the habit that matters most, so offer it even when the
    // learner is earlier in today's loop.
    const offerReview = here && here.key !== 'review' && cardsToday > 0;

    return (
        <section className={styles.pathCard} aria-labelledby="path-heading">
            <div className={styles.pathHead}>
                <h2 id="path-heading" className={styles.cardTitle}>Today&apos;s path</h2>
                <span className={styles.pathCount}>
                    {stops.filter(s => s.done).length} of {stops.length} done
                </span>
            </div>
            <div className={styles.path}>
                <svg className={styles.trail} viewBox="0 0 400 110" preserveAspectRatio="none" aria-hidden="true">
                    {[0, 1, 2].map(i => (
                        <line
                            key={i}
                            x1={50 + i * 100} y1={i % 2 === 0 ? 72 : 38}
                            x2={150 + i * 100} y2={i % 2 === 0 ? 38 : 72}
                            className={stops[i].done && stops[i + 1].done ? styles.trailDone : ''}
                            vectorEffect="non-scaling-stroke"
                        />
                    ))}
                </svg>
                <ol className={styles.nodes}>
                    {stops.map((stop, i) => (
                        <li key={stop.key} className={`${styles.node} ${styles[`node_${stop.key}`]} ${i === hereIndex ? styles.here : ''} ${stop.done ? styles.nodeDone : ''}`}>
                            <Link href={stop.href} className={styles.nodeLink} aria-current={i === hereIndex ? 'step' : undefined}>
                                {i === hereIndex && <span className={styles.hereTag}>You are here</span>}
                                <span className={styles.disc}>
                                    {ICONS[stop.key]}
                                    {stop.done && <span className={styles.doneTick} aria-label="done">{ICONS.check}</span>}
                                    {stop.badge && !stop.done ? <span className={styles.nodeBadge}>{stop.badge > 99 ? '99+' : stop.badge}</span> : null}
                                </span>
                                <b>{stop.name}</b>
                                <small>{stop.caption}</small>
                            </Link>
                        </li>
                    ))}
                </ol>
            </div>
            <div className={styles.nextStep}>
                {here ? (
                    <>
                        <div className={styles.nextText}>
                            <span className={styles.eyebrow}>Next</span>
                            <strong>{here.next.title}</strong>
                            <span>{here.next.detail}</span>
                        </div>
                        <div className={styles.nextActions}>
                            {offerReview && (
                                <Link href="/cards" className={styles.ghostButton}>
                                    Review {cardsToday} · {minutes} min
                                </Link>
                            )}
                            {here.next.focusInput ? (
                                <button type="button" className={`${styles.pressButton} ${styles[`press_${here.key}`]}`} onClick={onFocusInput}>
                                    {here.next.action}
                                </button>
                            ) : (
                                <Link href={here.next.href} className={`${styles.pressButton} ${styles[`press_${here.key}`]}`}>
                                    {here.next.action}
                                </Link>
                            )}
                        </div>
                    </>
                ) : (
                    <>
                        <div className={styles.nextText}>
                            <span className={styles.eyebrow}>Loop complete</span>
                            <strong>You did all four today!</strong>
                            <span>{streak?.current ? `Come back tomorrow for day ${streak.current + 1} of your streak.` : 'Come back tomorrow to start a streak.'}</span>
                        </div>
                        <div className={styles.nextActions}>
                            <Link href="/lyrics" className={styles.ghostButton}>Read a song</Link>
                        </div>
                    </>
                )}
            </div>
        </section>
    );
};

const RecentWork = ({ items }) => (
    <section className={styles.card} aria-labelledby="recent-heading">
        <div className={styles.cardHeader}>
            <h2 id="recent-heading" className={styles.cardTitle}>Pick up where you left off</h2>
            <Link href="/library" className={styles.cardLink}>Library</Link>
        </div>
        {items === null ? (
            <div className={styles.muted}>Loading…</div>
        ) : items.length === 0 ? (
            <div className={styles.emptyState}>
                <Mascot pose="sleep" size={64} />
                <span>Things you read will show up here so you can pick them back up.</span>
            </div>
        ) : (
            <ul className={styles.recentList}>
                {items.map(item => {
                    const isSentence = item.type === 'sentence';
                    const href = isSentence ? sentenceHref(item) : `/extended-text/${item.textId}`;
                    const label = isSentence ? item.text : (item.title || item.text);
                    return (
                        <li key={`${item.type}-${item.sentenceId || item.textId}`}>
                            <Link href={href} className={styles.recentItem}>
                                <span className={`${styles.recentText} ${HANGUL.test(label) ? styles.keepWords : ''}`}>{label}</span>
                                <span className={styles.recentMeta}>
                                    {isSentence ? (item.translation || 'Sentence') : `Paragraph · ${plural(item.sentenceCount || 0, 'sentence')}`}
                                </span>
                            </Link>
                        </li>
                    );
                })}
            </ul>
        )}
    </section>
);

const WordsCard = ({ totals }) => {
    const goal = nextMilestone(totals.words);
    const prev = [...MILESTONES].reverse().find(m => m <= totals.words) || 0;
    const pct = Math.max(4, Math.min(100, ((totals.words - prev) / (goal - prev)) * 100));
    return (
        <section className={`${styles.card} ${styles.wordsCard}`} aria-labelledby="words-heading">
            <h2 id="words-heading" className={styles.eyebrow}>Words saved</h2>
            <div className={styles.bigRow}>
                <span className={styles.bigNumber}>{totals.words.toLocaleString()}</span>
                {totals.wordsThisWeek ? <span className={styles.delta}>+{totals.wordsThisWeek} this week</span> : null}
            </div>
            <div className={styles.xpBar} role="progressbar" aria-valuemin={prev} aria-valuemax={goal} aria-valuenow={totals.words}>
                <i style={{ width: `${pct}%` }} />
            </div>
            <div className={styles.xpCaption}>
                <span>{(goal - totals.words).toLocaleString()} more to reach {goal.toLocaleString()}</span>
                <span>{totals.masteredWords.toLocaleString()} remembered well</span>
            </div>
        </section>
    );
};

const StreakCard = ({ progress }) => {
    const { streak, days } = progress;
    return (
        <section className={`${styles.card} ${styles.streakCard}`} aria-labelledby="streak-heading">
            <div className={styles.streakTop}>
                <span className={`${styles.streakFlame} ${streak.activeToday ? '' : styles.streakIdle}`}>{ICONS.flame}</span>
                <div>
                    <h2 id="streak-heading" className={styles.streakTitle}>{streak.current}-day streak</h2>
                    <span className={styles.streakSub}>
                        {streak.activeToday
                            ? `Best: ${plural(streak.best, 'day')}`
                            : streak.current ? 'Do one thing today to keep it going' : 'Read or review today to start one'}
                    </span>
                </div>
            </div>
            <WeekStrip days={days} />
        </section>
    );
};

const GrammarCard = ({ summary }) => {
    const total = summary?.total || 0;
    let line = 'Save grammar from any sentence you analyze. Horangi teaches it in two minutes, then it comes back in Review with your own words.';
    if (total) {
        const parts = [`${plural(total, 'grammar point')} on your path`];
        if (summary.due) parts.push(`${summary.due} due in Review`);
        if (summary.notStarted) parts.push(`${plural(summary.notStarted, 'lesson')} waiting`);
        line = `${parts.join(', ')}.`;
    }
    return (
        <section className={`${styles.card} ${styles.grammarCard}`} aria-labelledby="grammar-heading">
            <Tiger pose="study" size={72} />
            <div>
                <h2 id="grammar-heading" className={styles.cardTitle}>My grammar</h2>
                <p>{line}</p>
                <Link href={total ? '/my-grammar' : '/analyze'} className={styles.grammarButton}>
                    {total ? (summary.notStarted ? 'Start a lesson' : 'Open my grammar') : 'Find grammar to save'}
                </Link>
            </div>
        </section>
    );
};

const SpeakCard = ({ stats }) => {
    const left = stats?.allowance ? Math.floor(stats.allowance.leftSeconds / 60) : null;
    let line = 'Talk out loud with Horang and Sora: order coffee, take a taxi, make a friend in Seoul. They help when you get stuck.';
    if (stats?.calls) {
        line = `${plural(stats.calls, 'conversation')}, ${plural(minutesOf(stats.totalSeconds), 'minute')} of talking, ${stats.scenesCleared} of ${stats.scenesTotal} scenes cleared.`;
        if (left !== null) line += ` ${plural(left, 'minute')} left to talk ${stats.allowance.windowDays === 7 ? 'this week' : 'this month'}.`;
    }
    return (
        <section className={`${styles.card} ${styles.speakCard}`} aria-labelledby="speak-heading">
            <span className={styles.speakFaces} aria-hidden="true">
                <span style={{ '--face': 38, '--ring': '#3D64E8', '--fill': '#EAF0FF' }}><img src="/images/speak/sora/happy.webp" alt="" /></span>
                <span style={{ '--face': 57, '--ring': '#FF8A00', '--fill': '#FFF1DD' }}><img src="/images/speak/horang/happy.webp" alt="" /></span>
            </span>
            <div>
                <h2 id="speak-heading" className={styles.cardTitle}>Speak</h2>
                <p>{line}</p>
                <div className={styles.speakActions}>
                    <Link href="/speak?from=home" className={styles.speakButton} onClick={() => speakEvent('promo_click', { where: 'home_card' })}>{stats?.calls ? 'Start a conversation' : 'Try your first call'}</Link>
                    {stats?.calls > 0 && <Link href="/speak/history?from=home" className={styles.speakLink}>Your past conversations</Link>}
                </div>
            </div>
        </section>
    );
};

// For people who haven't tried Speak yet: a bigger card at the top of the column.
const SpeakPromo = ({ stats }) => {
    const minutes = stats?.allowance?.minutes;
    const per = stats?.allowance?.windowDays === 7 ? 'every week' : 'every month';
    useEffect(() => { speakEvent('promo_view', { where: 'home_promo' }); }, []);
    return (
        <section className={`${styles.card} ${styles.speakPromo}`} aria-labelledby="speak-promo-heading">
            <div className={styles.speakPromoArt} aria-hidden="true">
                <img src="/images/speak/horang/happy.webp" alt="" />
                <img src="/images/speak/sora/happy.webp" alt="" />
            </div>
            <div className={styles.speakPromoText}>
                <span className={styles.speakPromoTag}>New</span>
                <h2 id="speak-promo-heading" className={styles.cardTitle}>Talk out loud with Horang and Sora</h2>
                <p>Order coffee, take a taxi, make a friend in Seoul. They play the scene with you and help in English when you get stuck.{minutes ? ` You get ${minutes} free minutes ${per}.` : ''}</p>
                <Link href="/speak?from=home" className={styles.speakButton} onClick={() => speakEvent('promo_click', { where: 'home_promo' })}>
                    Try your first call
                </Link>
            </div>
        </section>
    );
};

const languageLabel = (code) => {
    try { return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) || 'Korean'; } catch { return 'Korean'; }
};
const perWindow = (days) => (days === 7 ? 'this week' : 'this month');

// Runs `fn` once, the first time at least half of the element is on screen.
// A card that was loaded but never scrolled to was not seen.
const useSeen = (fn) => {
    const ref = useRef(null);
    const run = useRef(fn);
    run.current = fn;
    useEffect(() => {
        const el = ref.current;
        if (!el) return undefined;
        if (typeof IntersectionObserver === 'undefined') { run.current(); return undefined; }
        const io = new IntersectionObserver((entries) => {
            if (entries.some((e) => e.isIntersecting)) { io.disconnect(); run.current(); }
        }, { threshold: 0.5 });
        io.observe(el);
        return () => io.disconnect();
    }, []);
    return ref;
};

// "Not now" on the card at the top of Home moves it back down the page for a week.
const TRY_HIDE_KEY = 'composeTryHiddenAt';
const TRY_HIDE_MS = 7 * 24 * 60 * 60 * 1000;
const tryHidden = () => {
    try { return Date.now() - Number(localStorage.getItem(TRY_HIDE_KEY) || 0) < TRY_HIDE_MS; } catch { return false; }
};
// The daily sentence for people who have written before: "Not now" hides it until tomorrow.
const DAILY_HIDE_KEY = 'composeDailyHiddenAt';
const DAILY_HIDE_MS = 16 * 60 * 60 * 1000;
const dailyHidden = () => {
    try { return Date.now() - Number(localStorage.getItem(DAILY_HIDE_KEY) || 0) < DAILY_HIDE_MS; } catch { return false; }
};

// Letters of the language being studied, to catch an answer typed in English letters.
const SCRIPT = { ko: /[\u3131-\u318E\uAC00-\uD7A3]/, ja: /[\u3040-\u30FF\u4E00-\u9FFF]/ };

// For people who haven't written a sentence in Compose yet: one sentence to
// write right here. Checking it opens Compose on the graded answer, as the
// first sentence of a normal set (the Compose page picks it up from
// sessionStorage "composeTry"). The plain card with a button got no presses.
// `top` is the wide version under the greeting, for people who already use
// Hanbok: in the side column the card sat more than a screen down and nobody
// reached it. `onHide` is its "Not now".
// `daily` is the same card for someone who has written before: `stats.next` is
// the next sentence of the set they left open (or a starter they have not had),
// offered once a day so there is a reason to come back.
const ComposeTry = ({ stats, language, top = false, daily = false, onHide }) => {
    const where = daily ? 'home_daily' : top ? 'home_try_top' : 'home_try';
    const router = useRouter();
    const name = languageLabel(language);
    const art = language === 'ja' ? 'ja' : 'ko';
    const starter = daily ? stats.next : stats.starter;
    const a = stats.allowance;
    const isNew = useComposeNew();
    const [text, setText] = useState('');
    const [showWords, setShowWords] = useState(false);
    const [wrongLetters, setWrongLetters] = useState(false);
    const touched = useRef(false);
    const seenRef = useSeen(() => composeEvent('promo_view', { where }));

    const check = (e) => {
        e.preventDefault();
        const answer = text.trim();
        if (!answer) return;
        if (SCRIPT[language] && !SCRIPT[language].test(answer)) { setWrongLetters(true); return; }
        try {
            // A sentence from an open set carries its ids; a starter carries its key.
            sessionStorage.setItem('composeTry', JSON.stringify({
                ...(starter.promptId ? { promptId: starter.promptId, setId: starter.setId } : { starter: starter.key }),
                native: starter.native, language, answer, at: Date.now(),
            }));
        } catch { /* storage blocked: Compose opens without the answer */ }
        composeEvent('promo_click', { where });
        router.push(`/compose?from=${where}`);
    };
    // Enter that only commits a Korean or Japanese syllable must not send the answer.
    const onKeyDown = (e) => { if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault(); };
    const onFocus = () => { if (!touched.current) { touched.current = true; composeEvent('try_focus', { where }); } };

    return (
        <section ref={seenRef} className={`${styles.card} ${styles.composePromo} ${styles.composeTry} ${top ? styles.composeTryTop : ''}`} aria-labelledby="compose-try-heading">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={styles.composePromoArt} src={`/images/compose/${art}-phone.webp`} alt="" />
            <form className={styles.composePromoText} onSubmit={check}>
                {top && onHide && (
                    <button type="button" className={styles.tryHide} onClick={() => { composeEvent('try_hide', { where }); onHide(); }}>Not now</button>
                )}
                {daily ? <span className={styles.composePromoTag}>Today</span> : isNew && <span className={styles.composePromoTag}>New</span>}
                <h2 id="compose-try-heading" className={styles.cardTitle}>{daily ? `Today's sentence to write in ${name}` : `Can you write this in ${name}?`}</h2>
                <p className={styles.trySentence}>{starter.native}</p>
                <div className={styles.tryRow}>
                    <input
                        type="text"
                        value={text}
                        onChange={(e) => { setText(e.target.value); setWrongLetters(false); }}
                        onKeyDown={onKeyDown}
                        onFocus={onFocus}
                        placeholder={`Type it in ${name}`}
                        aria-label={`Your answer in ${name}`}
                        lang={language}
                        maxLength={200}
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        enterKeyHint="go"
                    />
                    <button type="submit" className={styles.composeButton} disabled={!text.trim()}>Check it</button>
                </div>
                {wrongLetters && (
                    <p className={styles.tryNote} role="alert">
                        Write it in {name} letters. No {name} keyboard here?{' '}
                        <Link href="/compose?from=home" onClick={() => composeEvent('promo_click', { where: 'home_promo' })}>Say your answer out loud in Compose</Link>.
                    </p>
                )}
                {!starter.hints?.length ? null : showWords ? (
                    <ul className={styles.tryWords}>
                        {starter.hints.map((h) => <li key={h.word}><b lang={language}>{h.word}</b> {h.meaning}</li>)}
                    </ul>
                ) : (
                    <button type="button" className={styles.tryHint} onClick={() => { composeEvent('try_hint', { where }); setShowWords(true); }}>
                        Show me the words
                    </button>
                )}
                {daily ? (
                    <p className={styles.tryFine}>
                        {starter.promptId ? `Sentence ${starter.number} of ${starter.size} in the set you started.` : 'One sentence is enough for today.'}
                        {a?.tier === 0 ? ` ${plural(a.left, 'graded answer')} left ${perWindow(a.windowDays)}.` : ''}
                    </p>
                ) : (
                    <p className={styles.tryFine}>
                        You get it marked in a few seconds: what was right, what to fix and why.
                        {a?.tier === 0 ? ` ${a.checks} answers a week are free.` : ''}
                    </p>
                )}
            </form>
        </section>
    );
};

// The same card without a sentence to try (languages that have no starter yet):
// the painting from the Compose page with what it does and one button.
const ComposePromo = ({ stats, language }) => {
    const name = languageLabel(language);
    const art = language === 'ja' ? 'ja' : 'ko';
    const a = stats.allowance;
    const isNew = useComposeNew();
    const seenRef = useSeen(() => composeEvent('promo_view', { where: 'home_promo' }));
    return (
        <section ref={seenRef} className={`${styles.card} ${styles.composePromo}`} aria-labelledby="compose-promo-heading">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={styles.composePromoArt} src={`/images/compose/${art}-phone.webp`} alt="" />
            <div className={styles.composePromoText}>
                {isNew && <span className={styles.composePromoTag}>New</span>}
                <h2 id="compose-promo-heading" className={styles.cardTitle}>Write {name} and get it graded</h2>
                <p>
                    You get a sentence in your own language and write it in {name}. A few seconds later you see what was right, what to fix and why.
                    {a?.tier === 0 ? ` ${a.checks} graded answers a week are free.` : ''}
                </p>
                <Link href="/compose?from=home" className={styles.composeButton} onClick={() => composeEvent('promo_click', { where: 'home_promo' })}>
                    Write your first sentence
                </Link>
            </div>
        </section>
    );
};

// Once they have tried it: this week's numbers and a way back in.
const ComposeCard = ({ stats }) => {
    const a = stats.allowance;
    const week = stats.week || {};
    let line = 'Nothing written this week yet. A set is 8 sentences, and you can stop whenever you like.';
    if (week.answered) {
        line = `${plural(week.answered, 'sentence')} written this week`;
        line += Number.isFinite(week.avgScore) ? `, average score ${week.avgScore}.` : '.';
    }
    if (a && a.tier === 0) line += ` ${plural(a.left, 'graded answer')} left ${perWindow(a.windowDays)}.`;
    return (
        <section className={`${styles.card} ${styles.composeCard}`} aria-labelledby="compose-heading">
            <span className={styles.composeIcon} aria-hidden="true"><MaterialSymbolsEditNoteRounded /></span>
            <div>
                <h2 id="compose-heading" className={styles.cardTitle}>Compose</h2>
                <p>{line}</p>
                <Link href="/compose?from=home" className={styles.composeButton} onClick={() => composeEvent('promo_click', { where: 'home_card' })}>
                    {week.answered ? 'Write more sentences' : 'Write a set'}
                </Link>
            </div>
        </section>
    );
};

const TutorCard = () => (
    <section className={`${styles.card} ${styles.tutorCard}`} aria-labelledby="tutor-heading">
        <Tiger pose="teach" size={72} />
        <div>
            <h2 id="tutor-heading" className={styles.cardTitle}>Practice with Horangi</h2>
            <p>Chat with your tutor in Korean. Ask anything about the sentences you read.</p>
            <Link href="/tutor" className={styles.tutorButton}>Start a chat</Link>
        </div>
    </section>
);

const EXTENSION_DISMISS_KEY = 'hanbokExtensionCardDismissed';

// Suggests the browser extension to desktop Chrome users who do not have it.
// Visibility is decided after mount so server and client render the same.
const ExtensionCard = () => {
    const installed = useExtensionInstalled();
    const [eligible, setEligible] = useState(false);
    useEffect(() => {
        if (!CHROME_EXTENSION_URL || !isDesktopChrome()) return;
        let dismissed = false;
        try { dismissed = !!localStorage.getItem(EXTENSION_DISMISS_KEY); } catch { /* storage blocked */ }
        if (!dismissed) setEligible(true);
    }, []);

    if (!eligible || installed) return null;

    const dismiss = () => {
        try { localStorage.setItem(EXTENSION_DISMISS_KEY, '1'); } catch { /* storage blocked */ }
        setEligible(false);
    };

    return (
        <section className={`${styles.card} ${styles.extensionCard}`} aria-labelledby="extension-heading">
            <Mascot pose="teach" size={72} />
            <div>
                <h2 id="extension-heading" className={styles.cardTitle}>Hanbok in your browser</h2>
                <p>Select a sentence on any website to see what each word means, and save words without leaving the page.</p>
                <div className={styles.extensionActions}>
                    <a href={CHROME_EXTENSION_URL} target="_blank" rel="noopener noreferrer" className={styles.extensionButton}>Add to Chrome</a>
                    <Link href="/extension" className={styles.extensionLink}>Learn more</Link>
                    <button type="button" className={styles.extensionDismiss} onClick={dismiss}>Not now</button>
                </div>
            </div>
        </section>
    );
};

const ProgressPanel = ({ progress, speak }) => {
    const { totals, days } = progress;
    const hasActivity = days.some(d => d.analyzed || d.wordsSaved || d.reviews);
    return (
        <section className={`${styles.card} ${styles.progressCard}`} aria-labelledby="progress-heading">
            <div className={styles.cardHeader}>
                <h2 id="progress-heading" className={styles.cardTitle}>Your progress</h2>
            </div>
            <div className={styles.statGrid}>
                <div className={styles.statTile} style={{ '--tile-color': 'var(--bp-read)' }}>
                    <span>Sentences read</span>
                    <b>{totals.sentences.toLocaleString()}</b>
                    <small>{totals.analyzedThisWeek ? `+${totals.analyzedThisWeek} this week` : 'None yet this week'}</small>
                </div>
                <div className={styles.statTile} style={{ '--tile-color': 'var(--bp-keep-d)' }}>
                    <span>Cards reviewed</span>
                    <b>{totals.reviewsThisWeek.toLocaleString()}</b>
                    <small>this week</small>
                </div>
                <div className={styles.statTile} style={{ '--tile-color': 'var(--bp-und-d)' }}>
                    <span>Remembered</span>
                    <b>{totals.masteredWords.toLocaleString()}</b>
                    <small>reviewed well for 3+ weeks</small>
                </div>
                <Link href="/speak" className={styles.statTile} style={{ '--tile-color': 'var(--bp-purple-d)' }}>
                    <span>Minutes speaking</span>
                    <b>{minutesOf(speak?.weekSeconds).toLocaleString()}</b>
                    <small>{speak?.weekCalls ? `${plural(speak.weekCalls, 'call')} this week` : 'this week'}</small>
                </Link>
            </div>
            {hasActivity ? (
                <div className={styles.charts}>
                    <div>
                        <h3 className={styles.chartTitle}>Last 4 weeks</h3>
                        <TrendChart days={days.slice(-28)} />
                    </div>
                    <div>
                        <h3 className={styles.chartTitle}>Every day you showed up</h3>
                        <ActivityHeatmap days={days} />
                    </div>
                </div>
            ) : (
                <div className={`${styles.emptyState} ${styles.progressEmpty}`}>
                    <Mascot pose="point" size={64} />
                    <span>Your charts fill in as you read sentences, save words and review them. Come back after your first session.</span>
                </div>
            )}
        </section>
    );
};

const HomeView = () => {
    const { user } = useAuth();
    const cardsToday = useCardsToday(!!user);
    const { progress, loading } = useProgress(!!user, 84);
    const recent = useRecentWork(!!user);
    const [now] = useState(() => new Date());
    const inputRef = useRef(null);
    const grammar = useGrammarSummary(!!user);
    const speak = useSpeakStats(!!user);
    const { language, nativeLanguage } = useLanguage();
    const compose = useComposeStats(!!user, language, nativeLanguage);
    // One big "new" card at a time: Compose first, then Speak once they've written something.
    const composeIsNew = !!compose && !compose.tried;
    // People who have already broken a sentence down get the sentence to write
    // on the first screen, under the greeting. Someone brand new gets their
    // first breakdown there instead, and the card stays in the side column.
    const [tryHiddenNow, setTryHiddenNow] = useState(true);
    useEffect(() => { setTryHiddenNow(tryHidden()); }, []);
    const hideTry = () => {
        try { localStorage.setItem(TRY_HIDE_KEY, String(Date.now())); } catch { /* storage blocked */ }
        setTryHiddenNow(true);
    };
    const tryOnTop = composeIsNew && !!compose.starter && !tryHiddenNow && Array.isArray(recent) && recent.length > 0;
    // Once they have written, the next sentence takes that place once a day.
    // After the first answer the only way back was a small card far down the page.
    const [dailyHiddenNow, setDailyHiddenNow] = useState(true);
    useEffect(() => { setDailyHiddenNow(dailyHidden()); }, []);
    const hideDaily = () => {
        try { localStorage.setItem(DAILY_HIDE_KEY, String(Date.now())); } catch { /* storage blocked */ }
        setDailyHiddenNow(true);
    };
    const dailyOnTop = !!compose?.tried && !!compose.next && !dailyHiddenNow;
    const path = useTodayPath({ progress, cardsToday: cardsToday || 0, recent, grammarDue: grammar?.due || 0 });
    const planCard = usePlanCard();

    const firstName = user?.name ? user.name.split(' ')[0] : '';
    const streak = progress?.streak;

    let subline = 'What do you want to read today?';
    if (path.hereIndex === -1 && progress) {
        subline = 'You finished today\'s loop. Nice work!';
    } else if (streak?.current && streak.activeToday) {
        subline = `Day ${streak.current} of your streak. Keep walking the path.`;
    } else if (streak?.current) {
        subline = `Your ${plural(streak.current, 'day')} streak is waiting. One step keeps it alive.`;
    }

    const focusInput = () => {
        inputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        inputRef.current?.focus({ preventScroll: true });
    };

    return (
        <div className={styles.home}>
            <header className={styles.greeting}>
                <Mascot pose="wave" size={110} motion="bob" className={styles.greetingMascot} />
                <div className={styles.speech}>
                    <h1>{greetingFor(now)}{firstName ? `, ${firstName}` : ''}!</h1>
                    <p>{subline}</p>
                </div>
            </header>

            {tryOnTop && <ComposeTry stats={compose} language={language} top onHide={hideTry} />}
            {dailyOnTop && <ComposeTry stats={compose} language={language} top daily onHide={hideDaily} />}

            {/* First-run plan (components/onboarding): the questions until answered, then today's lines */}
            {planCard === 'setup' && <PlanSetupCard />}
            {planCard === 'today' && <TodayLinesCard recent={recent} />}
            {!planCard && Array.isArray(recent) && recent.length === 0 && <FirstBreakdownCard onOwnSentence={focusInput} trialDays={user?.plusTrialWaitingDays || 0} />}

            {progress || !loading ? (
                <DayPath path={path} streak={streak} onFocusInput={focusInput} />
            ) : (
                <section className={styles.pathCard}><div className={styles.muted}>Loading your day…</div></section>
            )}

            <div className={styles.columns}>
                <div className={styles.column}>
                    <DailySentenceCard streak={streak} />
                    <QuickInput inputRef={inputRef} />
                    <QuotaDisplay smallScreensOnly />
                    <RecentWork items={recent} />
                </div>
                <div className={styles.column}>
                    <AndroidTestCard where="home" />
                    {composeIsNew && !tryOnTop && (compose.starter
                        ? <ComposeTry stats={compose} language={language} />
                        : <ComposePromo stats={compose} language={language} />)}
                    {speak && !speak.calls && !composeIsNew && <SpeakPromo stats={speak} />}
                    {compose?.tried && <ComposeCard stats={compose} />}
                    {progress && <WordsCard totals={progress.totals} />}
                    {progress && <StreakCard progress={progress} />}
                    <GrammarCard summary={grammar} />
                    {speak && (speak.calls > 0 || composeIsNew) && <SpeakCard stats={speak} />}
                    <TutorCard />
                    <ExtensionCard />
                </div>
            </div>

            {progress && <ProgressPanel progress={progress} speak={speak} />}
        </div>
    );
};

export default HomeView;
