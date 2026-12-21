'use client';
import { useState } from 'react';
import Link from 'next/link';
import { preload } from 'react-dom';
import Tiger from '@/components/Tiger';
import { Faq, Reviews } from '@/components/adlanding/LandingParts';
import { track } from '@/lib/analytics';
import TryChat from './TryChat';
import ExampleChats from './ExampleChats';
import TutorPlans from './TutorPlans';
import styles from '@/styles/pages/tutorlanding.module.scss';
import { PLAN_PRICES, BASIC_FOR_SALE, formatPrice } from '@/lib/plans';

// The /tutor sales page: ask Horang one question for free, read full answers,
// see what each plan gets you. Everything renders in the server HTML (auth
// starts with user === null); the chat and plan buttons hydrate after.
// `account` is set for a signed-in free account ({ trialDays, chats }): its
// free question is saved into its chats, and the plan buttons go straight to
// checkout.

const USES = [
    {
        art: 'basics',
        title: 'Why this and not that?',
        text: 'Two forms that look the same. Horang explains when each one fits.',
        ask: 'When do I use 은/는 and when 이/가?',
        lang: 'ko',
    },
    {
        art: 'politeness',
        title: 'Is this rude?',
        text: 'Check how polite something sounds before you send it to your boss.',
        ask: 'How do I say no politely at work?',
        lang: 'ja',
    },
    {
        art: 'compose-new',
        title: 'Check my sentence',
        text: 'Paste what you wrote. Get a fixed version and the reason for each change.',
        ask: 'Can you check this? 저는 어제 친구를 만났어요 그리고 영화 봤어요.',
        lang: 'ko',
    },
    {
        art: 'lyrics',
        title: 'What does this line mean?',
        text: 'Songs, dramas and group chats, with the slang spelled out.',
        ask: 'What does 我太难了 mean? I keep seeing it online.',
        lang: 'zh',
    },
];

const FAQ = [
    {
        q: 'Is Horang a real person?',
        a: 'No. Horang is an AI tutor. It runs on an OpenAI model with teaching instructions we wrote for language learners, which is why it can answer at 3am in a few seconds.',
    },
    {
        q: 'Can Horang get things wrong?',
        a: 'Sometimes, like any AI. It is strongest on grammar, politeness and word choice. If an answer looks off, tap the thumbs down under it and tell us why, and check anything important with a native speaker.',
    },
    {
        q: 'What can I ask?',
        a: 'Grammar, what a word means, how polite something sounds, pronunciation, culture, and sentences you wrote or found. Horang sticks to language learning.',
    },
    {
        q: 'Which languages does Horang teach?',
        a: 'Korean, Japanese and Chinese (simplified and traditional), plus Spanish, French, German, Italian, Dutch, Russian, Turkish, Indonesian, Vietnamese and Hindi. Answers are in English.',
    },
    {
        q: 'What do I get for free?',
        a: 'One question on this page with no account. A free account gets one question a week here, and can ask Horang about any sentence it breaks down: 5 chats a month, 5 questions in each. Plus adds blank chats about anything, with more chats and longer ones.',
    },
    {
        q: 'How is this different from asking ChatGPT?',
        a: 'Horang only teaches languages and always answers with example sentences. Tap any example to break it down word by word. When you ask from a breakdown, Horang already knows the sentence you are looking at.',
    },
];

export default function TutorLanding({ account = null }) {
    const [prefill, setPrefill] = useState(null);
    preload('/images/hero/tutor-desk.webp', { as: 'image', fetchPriority: 'high', media: '(min-width: 43.75rem)' });
    preload('/images/hero/tutor-phone-sm.webp', { as: 'image', fetchPriority: 'high', media: '(max-width: 43.749rem)' });

    // A question from lower on the page goes into the hero chat.
    const askThis = (use) => {
        track('tutor_use_pick', { art: use.art });
        setPrefill({ text: use.ask, lang: use.lang, at: Date.now() });
        document.getElementById('ask')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };

    const toChat = (where) => {
        track('tutor_cta', { where });
        document.getElementById('ask')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => document.getElementById('tutor-try-q')?.focus({ preventScroll: true }), 450);
    };

    return (
        <div className={styles.page}>
            <section className={styles.hero}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className={styles.heroPhoneArt} src="/images/hero/tutor-phone-sm.webp" alt="" width={480} height={860} fetchPriority="high" decoding="async" />
                <div className={styles.heroInner}>
                    <div className={styles.heroCopy}>
                        <p className={styles.eyebrow}>AI tutor for Korean, Japanese and Chinese</p>
                        <h1 className={styles.title}>Stuck on something? <em>Ask Horang.</em></h1>
                        <p className={styles.lead}>
                            Grammar that makes no sense, a word you keep mixing up, how polite something sounds.
                            Ask in plain English and get a clear answer with examples.
                        </p>
                        <ul className={styles.facts}>
                            <li><strong>Seconds</strong>to start answering</li>
                            <li><strong>Any hour</strong>nothing to book</li>
                            {account
                                ? <li><strong>1 free</strong>question a week</li>
                                : <li><strong>1 free</strong>question, no account</li>}
                        </ul>
                        {account && (
                            // A full load, so the page opens straight into the chat app.
                            <a href="/tutor?view=chats" className={styles.myChats} onClick={() => track('tutor_cta', { where: 'myChats' })}>
                                {account.chats ? `Your chats with Horang (${account.chats})` : 'Your chats with Horang'}
                            </a>
                        )}
                    </div>
                    <div className={styles.heroChat}>
                        <Tiger pose="wave" size={150} label="" className={styles.heroTiger} />
                        <TryChat prefill={prefill} account={account} />
                    </div>
                </div>
            </section>

            <section className={styles.section}>
                <h2 className={styles.h2}>What people ask Horang</h2>
                <p className={styles.dek}>The questions a textbook skips and a translator can&apos;t answer. Tap one to ask it.</p>
                <div className={styles.uses}>
                    {USES.map((u) => (
                        <button key={u.art} type="button" className={styles.use} onClick={() => askThis(u)}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={`/images/topics/${u.art}.webp`} alt="" width={320} height={240} loading="lazy" />
                            <strong>{u.title}</strong>
                            <span className={styles.useText}>{u.text}</span>
                            <span className={styles.useAsk} lang={u.lang}>{u.ask}</span>
                        </button>
                    ))}
                </div>
            </section>

            <section className={`${styles.section} ${styles.sectionPaper}`}>
                <div className={styles.sectionIn}>
                    <h2 className={styles.h2}>Read a whole answer first</h2>
                    <p className={styles.dek}>Saved chats with Horang, follow-up questions included. Tap any example sentence to break it down.</p>
                    <ExampleChats />
                </div>
            </section>

            <section className={styles.section}>
                <div className={styles.split}>
                    <div>
                        <h2 className={`${styles.h2} ${styles.left}`}>Reading something? Ask about it.</h2>
                        <p className={`${styles.dek} ${styles.left}`}>
                            Break down a sentence and Horang already knows it. Tap Ask Horangi under the breakdown
                            and ask about the part that confused you. Free accounts can do this too.
                        </p>
                        <Link href="/analyze" className={styles.blueBtn} onClick={() => track('tutor_cta', { where: 'breakdown' })}>
                            Break down a sentence
                        </Link>
                    </div>
                    <div className={styles.bdCard} aria-hidden="true">
                        <p className={styles.bdTranslation}>&ldquo;The restaurant I went to yesterday was insanely good lol&rdquo;</p>
                        <div className={styles.bdChunks} lang="ko">
                            <span><small>eoje</small><b>어제</b><small>yesterday</small></span>
                            <span><small>gan</small><b>간</b><small>went to</small></span>
                            <span><small>sikdang</small><b>식당</b><small>restaurant</small></span>
                            <span><small>jonmasieosseo</small><b>존맛이었어</b><small>was insanely good</small></span>
                        </div>
                        <div className={styles.bdAsk}>
                            <div className={styles.bdAskHead}><Tiger pose="happy" size={34} label="" /> Ask Horangi</div>
                            <div className={styles.bdAskQ} lang="ko">Can I say 존맛 to my teacher?</div>
                            <div className={styles.bdAskA}>
                                <p><b>Better not.</b> 존맛 is slang from 존나 맛있다, and 존나 is a swear word. With friends it&apos;s fine. To a teacher, say:</p>
                                <p className={styles.bdEx} lang="ko">정말 맛있었어요.</p>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section className={`${styles.section} ${styles.sectionSoft}`} id="plans">
                <div className={styles.sectionIn}>
                    <h2 className={styles.h2}>What you get on each plan</h2>
                    <p className={styles.dek}>Every plan includes Horang. The difference is how much you can ask.</p>
                    <TutorPlans account={account} />
                    <p className={styles.plansMore}>
                        Or pay yearly: {formatPrice(PLAN_PRICES.plus.yearly)} for Plus{BASIC_FOR_SALE ? `, ${formatPrice(PLAN_PRICES.basic.yearly)} for Basic` : ''}. <Link href="/pricing">See every plan</Link>
                    </p>
                </div>
            </section>

            <Reviews stats={null} />

            <Faq items={FAQ} />

            <section className={styles.final}>
                <Tiger pose="celebrate" size={120} label="" className={styles.finalTiger} />
                <h2>{account ? 'Ask your free question' : 'Ask your first question'}</h2>
                <p>{account ? 'One question a week is on us, and it stays in your chats.' : 'One question is free, no account needed.'}</p>
                <button type="button" className={styles.yellowBtn} onClick={() => toChat('final')}>Ask Horang now</button>
            </section>
        </div>
    );
}
