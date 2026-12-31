// Lifecycle ("upgrade") emails to free users. OFF unless both
// LIFECYCLE_EMAILS_ENABLED=true and EMAIL_ENABLED=true are set.
//
// Four emails:
//   limit   - used all their free analyses this week (at most once per 30 days)
//   next    - account 20-72 hours old with 0 or 1 analyses: one sentence to
//             try next, in their language, linked straight into the analyzer
//             (once ever). Goes to every plan, including card trials: it is
//             about coming back, not upgrading
//   day3    - verified account 3-7 days old with at least 1 analysis (once ever)
//   winback - 3+ analyses, last one 14-60 days ago (once ever)
//
// The rules and templates are pure functions on plain objects so they can be
// unit tested (test/lifecycleEmails.test.js). The DB code around them is thin.
// Each send is claimed on the user doc (lifecycleEmails.<type> = Date) with a
// conditional updateOne before the email goes out, so a crash can't double-send.

const crypto = require('crypto');
const getPreviousSunday = require('../utils/getPreviousSunday');
const { lineFor } = require('../utils/onboarding');
const { planPrices } = require('../utils/planPrices');

const SITE_URL = 'https://hanbokstudy.com';
const DAY_MS = 24 * 60 * 60 * 1000;
const { FREE_WEEKLY_SENTENCES: WEEKLY_FREE_LIMIT } = require('../utils/sentenceQuota');
const LIMIT_COOLDOWN_DAYS = 30;
const RUN_CAP = 200;              // most emails sent per run
const SEND_DELAY_MS = 2000;       // pause between sends so the mail host isn't flooded
const RUN_INTERVAL_MS = 60 * 60 * 1000;
const FIRST_RUN_DELAY_MS = 60 * 1000;
const EMAIL_TYPES = ['limit', 'next', 'day3', 'winback'];
const SIGNATURE = 'James from Hanbok';

// ---------- switch and secret ----------

const getUnsubscribeSecret = (env = process.env) =>
    env.EMAIL_UNSUBSCRIBE_SECRET || env.SESSION_SECRET || null;

const isEnabled = (env = process.env) =>
    env.LIFECYCLE_EMAILS_ENABLED === 'true' &&
    env.EMAIL_ENABLED === 'true' &&
    !!getUnsubscribeSecret(env);

// Which emails may go out: LIFECYCLE_EMAIL_TYPES=next,limit (comma list).
// Unset means all of them. A type left out is never queried or sent.
const enabledTypes = (env = process.env) => {
    const raw = env.LIFECYCLE_EMAIL_TYPES;
    if (raw == null || raw.trim() === '') return [...EMAIL_TYPES];
    const wanted = raw.split(',').map((t) => t.trim()).filter(Boolean);
    return EMAIL_TYPES.filter((t) => wanted.includes(t));
};

// ---------- unsubscribe tokens ----------

const signUnsubscribeToken = (userId, secret) =>
    crypto.createHmac('sha256', secret).update(String(userId)).digest('hex');

const verifyUnsubscribeToken = (userId, token, secret) => {
    if (!secret || typeof token !== 'string' || !/^[0-9a-f]{64}$/i.test(token)) return false;
    const expected = Buffer.from(signUnsubscribeToken(userId, secret), 'hex');
    const given = Buffer.from(token, 'hex');
    return given.length === expected.length && crypto.timingSafeEqual(given, expected);
};

const unsubscribeUrl = (userId, secret) =>
    `${SITE_URL}/api/email/unsubscribe?u=${encodeURIComponent(userId)}&t=${signUnsubscribeToken(userId, secret)}`;

// ---------- eligibility rules (pure) ----------

const daysBetween = (earlier, later) => (later.getTime() - new Date(earlier).getTime()) / DAY_MS;

// Returns why a user can't get any lifecycle email, or null if they can.
// allowPaid: the next email also goes to paying and card-trial accounts.
const skipReason = (user, { allowPaid = false } = {}) => {
    if (!user) return 'missing';
    if (!user.email || typeof user.email !== 'string') return 'no-email';
    if (!allowPaid && (user.tier || 0) > 0) return 'paid';
    // Google users have no verified flag; only email signups can be unverified
    if (!user.googleId && user.verified === false) return 'unverified';
    if (user.emailPrefs && user.emailPrefs.marketing === false) return 'unsubscribed';
    return null;
};

const sentAt = (user, type) => user.lifecycleEmails && user.lifecycleEmails[type];

// rateLimit: the user's rate_limits doc; weekStart: start of the current week
const isEligibleForLimit = (user, rateLimit, now = new Date(), weekStart = getPreviousSunday()) => {
    if (skipReason(user)) return false;
    if (!rateLimit || !rateLimit.weekStartDate) return false;
    if (new Date(rateLimit.weekStartDate) < weekStart) return false;
    if ((rateLimit.weekSentences || 0) < WEEKLY_FREE_LIMIT) return false;
    const last = sentAt(user, 'limit');
    return !last || daysBetween(last, now) >= LIMIT_COOLDOWN_DAYS;
};

// Most new accounts never come back after day one (Dec 2026: 1 of 24 returned
// the next week; 116 of 145 sign-ups did a breakdown, 22 came back). A day
// later, hand anyone who hasn't made a second breakdown one short sentence to
// try. Someone with two already came back for more, so they're left alone.
// Card trials are included: they are the people a second breakdown matters
// most for, and the lifecycle emails otherwise skip them.
const NEXT_MAX_SENTENCES = 1;
const isEligibleForNext = (user, sentenceCount, now = new Date()) => {
    if (skipReason(user, { allowPaid: true })) return false;
    if (sentAt(user, 'next') || !user.dateCreated) return false;
    const hours = daysBetween(user.dateCreated, now) * 24;
    return hours >= 20 && hours <= 72 && sentenceCount <= NEXT_MAX_SENTENCES;
};

// Short everyday lines, picked by userId so a resend would match.
const NEXT_SENTENCES = {
    ko: [
        { text: '오늘 뭐 해?', en: 'What are you doing today?' },
        { text: '배고파서 라면 먹으려고요.', en: "I'm hungry, so I'm going to eat ramyeon." },
        { text: '이 노래 진짜 좋다.', en: 'This song is really good.' },
        { text: '내일 시간 있어요?', en: 'Do you have time tomorrow?' },
        { text: '한국어 공부하는 게 재미있어요.', en: 'Studying Korean is fun.' },
    ],
    ja: [
        { text: '今日は何するの？', en: 'What are you doing today?' },
        { text: 'お腹すいたからラーメン食べよう。', en: "I'm hungry, so let's eat ramen." },
        { text: 'この曲、本当にいいね。', en: 'This song is really good.' },
        { text: '明日、時間ありますか？', en: 'Do you have time tomorrow?' },
        { text: '日本語の勉強は楽しいです。', en: 'Studying Japanese is fun.' },
    ],
    zh: [
        { text: '你今天做什么？', en: 'What are you doing today?' },
        { text: '我饿了，想吃面条。', en: "I'm hungry and want to eat noodles." },
        { text: '这首歌真好听。', en: 'This song sounds really good.' },
    ],
};
const LANGUAGE_NAMES = { ko: 'Korean', ja: 'Japanese', zh: 'Chinese' };

// Up to two words from someone's own breakdown worth keeping: content words
// (nouns, verbs, adjectives, adverbs) in dictionary form, with a short meaning.
// Names, pronouns, particles, endings and helper words are skipped, and so are
// the most common first-week words when anything else is left. Longer words
// win (they are rarely the basic ones); they are listed in sentence order.
const KEEP_TYPE = /noun|verb|adjective|adverb/i;
const SKIP_TYPE = /proper|pronoun|auxiliary|bound|dependent|copula|particle|ending/i;
const COMMON_WORDS = new Set([
    '오늘', '내일', '어제', '지금', '시간', '사람', '친구', '것', '거', '때', '집', '일', '말', '저', '나', '우리',
    '하다', '있다', '없다', '되다', '이다', '아니다', '가다', '오다', '보다', '먹다', '좋다', '싫다', '많다',
    '알다', '모르다', '주다', '싶다', '같다', '너무', '정말', '진짜', '아주', '잘', '안', '못', '좀', '다', '또',
    '今日', '明日', '昨日', '今', '時間', '人', '友達', 'こと', 'もの', '私', 'する', 'いる', 'ある', 'なる',
    '行く', '来る', '見る', '言う', '食べる', 'いい', '良い', 'とても', '本当',
]);
const keepWordsFrom = (components, max = 2) => {
    const found = [];
    for (const c of Array.isArray(components) ? components : []) {
        const type = String(c?.type || '');
        if (!KEEP_TYPE.test(type) || SKIP_TYPE.test(type)) continue;
        const word = String(c.dictionary_form || c.text || '').trim();
        const raw = typeof c.meaning === 'string' ? c.meaning : c.meaning?.description;
        const meaning = String(raw || '').replace(/\([^)]*\)/g, '').split(/[,;]/)
            .map((m) => m.trim()).filter(Boolean).slice(0, 2).join(', ');
        if (!word || !meaning || Array.from(word).length > 12 || found.some((w) => w.word === word)) continue;
        found.push({ word, meaning: meaning.length > 40 ? `${meaning.slice(0, 39).trimEnd()}…` : meaning, at: found.length });
    }
    const rarer = found.filter((w) => !COMMON_WORDS.has(w.word));
    return (rarer.length ? rarer : found)
        .sort((a, b) => Array.from(b.word).length - Array.from(a.word).length || a.at - b.at)
        .slice(0, max)
        .sort((a, b) => a.at - b.at)
        .map(({ word, meaning }) => ({ word, meaning }));
};
const clipText = (text, max) => {
    const chars = Array.from(String(text || '').trim());
    return chars.length > max ? `${chars.slice(0, max - 1).join('').trimEnd()}…` : chars.join('');
};

const nextSentenceFor = (userId, language) => {
    const lang = NEXT_SENTENCES[String(language || '').slice(0, 2)] ? String(language).slice(0, 2) : 'ko';
    const list = NEXT_SENTENCES[lang];
    return { lang, ...list[Math.abs(Number(userId) || 0) % list.length] };
};

const isEligibleForDay3 = (user, sentenceCount, now = new Date()) => {
    if (skipReason(user)) return false;
    if (sentAt(user, 'day3') || !user.dateCreated) return false;
    const age = daysBetween(user.dateCreated, now);
    return age >= 3 && age <= 7 && sentenceCount >= 1;
};

const isEligibleForWinback = (user, sentenceCount, lastSentenceDate, now = new Date()) => {
    if (skipReason(user)) return false;
    if (sentAt(user, 'winback') || !lastSentenceDate) return false;
    const idle = daysBetween(lastSentenceDate, now);
    return sentenceCount >= 3 && idle >= 14 && idle <= 60;
};

// ---------- templates (pure) ----------

const withUtm = (path, campaign) => {
    const url = new URL(path, SITE_URL);
    url.searchParams.set('utm_source', 'email');
    url.searchParams.set('utm_medium', 'lifecycle');
    url.searchParams.set('utm_campaign', campaign);
    // Gumroad's sale ping leaves out utm_* tags; this plain one gets through
    // (services/gumroadSales.js).
    if (/(^|\.)gumroad\.com$/.test(url.hostname)) url.searchParams.set('hb_from', 'email');
    return url.toString();
};

const escapeHtml = (value) => String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const firstName = (name) => {
    const first = String(name || '').trim().split(/\s+/)[0];
    return first || 'there';
};

// "So far on Plus you have analyzed 12 sentences and saved 30 words."
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const usageLine = (sentences, words, lead) => {
    const parts = [];
    if (sentences > 0) parts.push(`analyzed ${plural(sentences, 'sentence')}`);
    if (words > 0) parts.push(`saved ${plural(words, 'word')}`);
    if (parts.length === 0) return 'There is still time to try sentence breakdowns, audio and Speak with Horang and Sora.';
    return `${lead} ${parts.join(' and ')}.`;
};

const offerLabel = (offer) => (offer.percentOff ? `${offer.percentOff}% off` : `$${offer.amountOff} off`);
const offerPrice = (list, offer) => {
    const price = offer.percentOff
        ? Math.round(list * (100 - offer.percentOff)) / 100
        : Math.max(0, list - (offer.amountOff || 0));
    return `$${Number.isInteger(price) ? price : price.toFixed(2)}`;
};
const offerDeadline = (offer) => new Date(offer.endsAt).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC',
});

// Each template returns { subject, paragraphs, button: {label, path}, extra? }.
// paragraphs are plain strings; links inside paragraphs use { text, path } items.
const COPY = {
    limit: (name) => ({
        subject: `You've used this week's ${WEEKLY_FREE_LIMIT} free analyses`,
        intro: `Hi ${name},`,
        paragraphs: [
            `You've used all ${WEEKLY_FREE_LIMIT} of your free sentence analyses this week. That's a good sign you're studying regularly.`,
            "You have two options. You can wait: your free analyses reset every Sunday, and everything you've saved stays in your Library.",
            planPrices().basicForSale
                ? 'Or, if you want to keep going now, Basic gives you unlimited analyses. The yearly plan is $40 a year, which works out to about $3.33 a month (or $4 month to month). Plus is $99 a year or $10 a month and adds more audio and grammar practice.'
                : `Or, if you want to keep going now, Plus gives you unlimited analyses, audio for every sentence and unlimited grammar practice. It is ${planPrices().plusYearlyLabel} a year, about ${planPrices().plusPerMonthLabel} a month, or ${planPrices().plusMonthlyLabel} month to month.`,
            "Either way is fine. I'd rather you keep learning than feel rushed.",
        ],
        button: { label: 'See plans', path: '/pricing' },
    }),
    // Plain, so it reads like a note from a person and lands in Primary.
    // With one breakdown, it is about their own sentence: the stock-sentence
    // version reached 21 people and none came back within 3 days (Dec 24).
    next: (name, { count = 0, sentence = nextSentenceFor(0, 'ko'), paid = false, first = null } = {}) => (first ? {
        plain: true,
        subject: first.words.length
            ? `${first.words.map((w) => w.word).join(' and ')}, from your sentence`
            : `Your sentence on Hanbok: ${clipText(first.text, 40)}`,
        intro: `Hi ${name},`,
        paragraphs: [
            'You broke down this sentence on Hanbok:',
            clipText(first.text, 200),
            ...(first.words.length
                ? [first.words.length === 1 ? 'One word from it worth keeping:' : 'Two words from it worth keeping:',
                    ...first.words.map((w) => `${w.word}: ${w.meaning}`)]
                : []),
            'A word sticks when you see it again. Your breakdown is saved, with a button that keeps its new words as flashcards.',
            paid
                ? 'Your plan has no weekly limit, so break down as many as you like.'
                : `Your free account has ${WEEKLY_FREE_LIMIT} breakdowns a week, and they come back every Sunday.`,
        ],
        button: { label: 'Open my breakdown', path: `/sentence/${encodeURIComponent(first.key)}` },
        links: [{ label: `Or try a new one, ${sentence.text} (${sentence.en})`, path: `/analyze?text=${encodeURIComponent(sentence.text)}` }],
        ...(paid && { footer: "You're getting this because you have a Hanbok account." }),
    } : {
        plain: true,
        subject: `Try this one: ${sentence.text}`,
        intro: `Hi ${name},`,
        paragraphs: [
            count > 0
                ? `Thanks for trying Hanbok. Here's a short ${LANGUAGE_NAMES[sentence.lang]} sentence to break down next:`
                : `Thanks for signing up for Hanbok. Here's a short ${LANGUAGE_NAMES[sentence.lang]} sentence to start with:`,
            `${sentence.text} (${sentence.en})`,
            'The link puts it in the analyzer for you. One tap and you see what each word and ending does.',
            paid
                ? 'Your plan has no weekly limit, so break down as many as you like.'
                : `Your free account has ${WEEKLY_FREE_LIMIT} breakdowns a week, and they come back every Sunday.`,
        ],
        button: { label: 'Break it down', path: `/analyze?text=${encodeURIComponent(sentence.text)}` },
        ...(paid && { footer: "You're getting this because you have a Hanbok account." }),
    }),
    // v2 (Dec 26): a plain note from James with one question to reply to and a
    // link back to their last breakdown. v1 was a branded list of three
    // features (Library, My Grammar, extension): it landed in Gmail's
    // Promotions tab and got no clicks (Dec 24-26).
    day3: (name, { lang = 'ko', last = null } = {}) => {
        const language = LANGUAGE_NAMES[lang] || 'Korean';
        return {
            plain: true,
            anchor: true,
            fromName: 'James from Hanbok',
            subject: `What are you learning ${language} for?`,
            intro: `Hi ${name},`,
            paragraphs: [
                `I'm James, and I make Hanbok. You tried it a few days ago, so I wanted to ask: what are you learning ${language} for? A trip, a show, a class, family, something else?`,
                'Just reply with a line. It comes straight to me, and it helps me decide what to make next.',
                ...(last ? ["And if you want to pick up where you left off, here's your last sentence:", clipText(last.text, 200)] : []),
            ],
            button: last
                ? { label: 'Open my last breakdown', path: `/sentence/${encodeURIComponent(last.key)}` }
                : { label: 'Open Hanbok', path: '/home' },
        };
    },
    // Sent by services/streakEmails.js, not by the lifecycle run
    streak: (name, { streak, sentence }) => ({
        subject: `Your ${streak}-day streak ends at midnight`,
        intro: `Hi ${name},`,
        paragraphs: [
            `You've studied Korean ${streak} days in a row. One sentence tonight keeps the streak going.`,
            `Today's sentence is ${sentence.text} (roughly: "${sentence.gist}"). Breaking it down is free and counts for your streak.`,
        ],
        button: { label: 'Break it down', path: `/analyze?text=${encodeURIComponent(sentence.text)}` },
        footer: "You're getting this because you have a Hanbok streak going.",
    }),
    // Sent by services/morningEmails.js to learners who asked for it when they
    // set up their plan (utils/onboarding). Plain, like `next`.
    morning: (name, { line, more = [], words = [], due = 0, stopUrl }) => ({
        plain: true,
        subject: `Today's line: ${line.text}`,
        intro: `Hi ${name},`,
        paragraphs: [
            `Here's your ${LANGUAGE_NAMES[line.lang]} line for today:`,
            `${line.text} (${line.en})`,
            ...(more.length > 0
                ? [`And ${more.length === 1 ? 'one more' : `${more.length} more`} from your plan: ${more.map((l) => `${l.text} (${l.en})`).join(', ')}. They're on your Home page.`]
                : []),
            more.length > 0
                ? "Breaking these down is free. They don't use your weekly breakdowns."
                : "Breaking it down is free. It doesn't use one of your weekly breakdowns.",
            ...(due > 0 && words.length > 0
                ? [`You also have ${plural(due, 'word')} ready to review: ${words.map((w) => (w.meaning ? `${w.word} (${w.meaning})` : w.word)).join(', ')}.`]
                : []),
        ],
        button: { label: 'Break it down', path: `/analyze?text=${encodeURIComponent(line.text)}` },
        links: due > 0 && words.length > 0 ? [{ label: 'Review your words', path: '/cards' }] : [],
        footer: "You're getting this because you asked for a line each morning when you set up Hanbok.",
        stop: stopUrl ? { label: 'Stop morning emails', url: stopUrl } : null,
    }),
    // Sent by services/reviewEmails.js when saved words are due for review.
    // Words only, no meanings: the point is to wonder if you still know them.
    // v2 (Dec 26): one word as a question, with the sentence it came from, and
    // no answer until they tap. v1 listed up to five words under "N words
    // you're about to forget": it reached Primary but 2 of 81 reminders led to
    // a review within 48 hours, and none were clicked (Dec 24-26).
    review: (name, { language = null, due = 1, words = [], first = null, path = '/cards', stopUrl } = {}) => {
        const kind = language ? `${language} ` : '';
        const word = first?.word || words[0] || '';
        const others = Math.max(0, due - 1);
        return {
            plain: true,
            anchor: true,
            subject: word ? `Do you still remember ${word}?` : `Your ${kind}words are due for review`,
            intro: `Hi ${name},`,
            paragraphs: [
                ...(first?.sentence
                    ? [`You saved ${word} on Hanbok, from this sentence:`, clipText(first.sentence, 200)]
                    : [`You saved the ${kind}word ${word} on Hanbok.`]),
                'Do you remember what it means? Think of it first, then check.',
                others > 0
                    ? `${others} more ${others === 1 ? 'word is' : 'words are'} due after it. The whole review takes about a minute.`
                    : 'It takes a few seconds.',
            ],
            button: { label: 'Check my answer', path },
            footer: "You're getting this because you saved words on Hanbok.",
            stop: stopUrl ? { label: 'Stop review reminders', url: stopUrl } : null,
        };
    },
    // Sent by services/trialEmails.js, not by the lifecycle run.
    // data: { sentences, words, endsAt, offer } (offer = trial-end deal or null)
    trialEnding: (name, { sentences = 0, words = 0 } = {}) => ({
        subject: 'Your free Plus trial ends in a day',
        intro: `Hi ${name},`,
        paragraphs: [
            usageLine(sentences, words, 'So far on Plus you have'),
            `After that your account goes back to the free plan: ${WEEKLY_FREE_LIMIT} sentence breakdowns a week, limited audio, and 5 minutes of Speak a week.`,
            `To keep Plus, it is ${planPrices().plusYearlyLabel} a year (about ${planPrices().plusPerMonthLabel} a month) or ${planPrices().plusMonthlyLabel} month to month.${planPrices().basicForSale ? ' Basic is $40 a year if you mostly need unlimited breakdowns.' : ''} You can cancel anytime from your profile.`,
        ],
        button: { label: 'Keep Plus', path: '/pricing' },
        footer: "You're getting this because you started a free Plus trial on Hanbok.",
    }),
    // Sent by services/cardTrialReminder.js when Stripe says a card trial ends in 3 days.
    // data: { endsAt: Date, charge: '$10 a month' | null }
    cardTrialEnding: (name, { endsAt, charge = null } = {}) => {
        const { formatDate } = require('./cardTrialReminder');
        const day = formatDate(endsAt);
        return {
            subject: `Your Plus trial ends ${day}`,
            intro: `Hi ${name},`,
            paragraphs: [
                `Your free Plus trial ends on ${day}. That day your card will be charged ${charge || 'for your Plus plan'}, and Plus keeps going without a break.`,
                "If you want to keep it, you don't need to do anything.",
                "If you'd rather not pay, cancel before then: open your profile on Hanbok and click the Manage Subscription link. You won't be charged.",
                'Questions about any of this? Just reply.',
            ],
            button: { label: 'Open my profile', path: '/profile' },
            footer: "You're getting this because you started a Plus trial on Hanbok and it ends soon.",
        };
    },
    // Sent by services/checkoutRecovery.js when a trial checkout expires unfinished.
    // data: { days }
    checkoutRecovery: (name, { days = 7 } = {}) => ({
        subject: `Your ${days} free days of Plus are still here`,
        intro: `Hi ${name},`,
        paragraphs: [
            "You started a free Plus trial on Hanbok but didn't finish checking out. That's fine, nothing was charged.",
            `Your ${days} free days are still waiting: unlimited sentence breakdowns, audio for every sentence, and unlimited flashcards and grammar practice.`,
            `It's $0 today, then ${planPrices().plusMonthlyLabel} a month if you keep it. We email you 3 days before the trial ends, and you can cancel anytime from your profile.`,
            'If something got in the way at checkout, just reply and tell me. I read every reply.',
        ],
        // Opens the pricing page on monthly, the price the email quotes.
        button: { label: 'Start my free days', path: '/pricing?billing=monthly' },
        footer: "You're getting this because you started a Plus trial checkout on Hanbok.",
    }),
    // Sent by services/inviteRewards.js when a friend they invited has paid for
    // Plus. data: { kind: 'credit', interval, cents } | { kind: 'gift', endsAt }.
    // It says a friend, never which one.
    inviteReward: (name, { kind = 'gift', interval = 'month', cents = 999, endsAt = null } = {}) => ({
        subject: kind === 'credit' && interval === 'year' ? `You have $${(cents / 100).toFixed(2)} off your next renewal` : 'Your free month of Plus is here',
        intro: `Hi ${name},`,
        paragraphs: [
            'A friend you invited just became a paying Plus member. Thank you for sharing Hanbok.',
            kind === 'credit'
                ? interval === 'year'
                    ? `A free month of Plus, $${(cents / 100).toFixed(2)}, will come off your next yearly renewal. You don't need to do anything.`
                    : "Your next monthly bill is covered. You don't need to do anything."
                : `Plus is on for your account now, free until ${new Date(endsAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}. We didn't ask for a card, so there is nothing to cancel. After that you go back to the free plan.`,
            'You get another free month each time a friend you invite does the same.',
        ],
        button: { label: 'Your invite link', path: '/profile#invite' },
        footer: "You're getting this because someone joined Hanbok through your invite link.",
        plain: true,
    }),
    // monthly = the cheap-first-month offer (TRIAL_END_MONTHLY_COUPON_ID) or null
    trialEnded: (name, { sentences = 0, words = 0, offer = null, monthly = null } = {}) => ({
        subject: offer ? `Your Plus trial ended. Here's ${offerLabel(offer)} until ${offerDeadline(offer)}` : 'Your Plus trial has ended',
        intro: `Hi ${name},`,
        paragraphs: [
            `Your free week of Plus is over and your account is back on the free plan. ${usageLine(sentences, words, 'During the trial you')}`,
            'Everything you saved is still in your Library.',
            offer
                ? `If you want Plus back, here is a thank-you for trying it: ${offerLabel(offer)} a yearly plan. Plus comes to ${offerPrice(planPrices().plusYearly, offer)} ${offer.duration === 'forever' ? 'a year' : 'for your first year'} instead of ${planPrices().plusYearlyLabel}${planPrices().basicForSale ? `, and Basic to ${offerPrice(40, offer)}` : ''}. It is applied automatically at checkout and ends ${offerDeadline(offer)}.`
                : `If you want Plus back, it is ${planPrices().plusYearlyLabel} a year (about ${planPrices().plusPerMonthLabel} a month) or ${planPrices().plusMonthlyLabel} month to month.${planPrices().basicForSale ? ' Basic is $40 a year for unlimited breakdowns.' : ''}`,
            ...(monthly ? [`Not ready for a year? Your first month of Plus is ${offerPrice(planPrices().plusMonthly, monthly)}, then ${planPrices().plusMonthlyLabel} a month, cancel anytime. That price is yours until ${offerDeadline(monthly)}.`] : []),
            'And if something kept you from upgrading, just reply and tell me. I read every reply.',
        ],
        button: { label: offer ? 'Get Plus at the trial price' : 'See plans', path: '/pricing' },
        footer: "You're getting this because you started a free Plus trial on Hanbok.",
    }),
    // Sent by services/freeWeekEmail.js, once, to older free accounts that the
    // returning-user trial (RETURNING_TRIAL_ENABLED) hasn't reached yet.
    freeWeek: (name) => ({
        subject: 'A free week of Hanbok Plus is waiting for you',
        intro: `Hi ${name},`,
        paragraphs: [
            "You made a Hanbok account a while ago, and you never got to try Plus. So the next time you sign in, you'll have a week of it free. No card, nothing to cancel.",
        ],
        list: [
            { title: 'Unlimited sentence breakdowns.', body: 'Paste anything in Korean (a lyric, a text from a friend, a sign) and see every word and grammar point.' },
            { title: 'Unlimited grammar practice.', body: 'Practice questions on the grammar from your own sentences, plus the Horangi lessons.' },
            { title: 'Speaking practice.', body: 'Talk out loud with Horang and Sora, up to two hours a month instead of five minutes a week.' },
        ],
        after: [
            'When the week ends you go back to the free plan, and everything you saved stays.',
        ],
        button: { label: 'Start my free week', path: '/home' },
    }),
    // Sent by services/founderEmail.js, once, from James to every account.
    // founderFree: data { trialEligible } (can still start the 7-day card trial)
    founderFree: (name, { trialEligible = false } = {}) => ({
        subject: 'You can put Hanbok on your phone now',
        intro: `Hi ${name},`,
        paragraphs: [
            "I'm James. I make Hanbok, and I don't send many emails, so I'll keep this short.",
            "Hanbok now installs on your phone like an app. It opens full screen from your home screen, with the same account and everything you saved. There's no app store involved. It takes about 20 seconds on iPhone or Android, and the link below shows you how.",
            "You can also take a photo of Korean or Japanese text, like a menu or a page of your textbook, and get it broken down. It's the camera button on the Analyze page.",
            trialEligible
                ? `If ${WEEKLY_FREE_LIMIT} breakdowns a week isn't enough for you, you can try Plus free for 7 days. You add a card, we email you 3 days before the trial ends, and you can cancel from your profile.`
                : planPrices().basicForSale
                    ? `If ${WEEKLY_FREE_LIMIT} breakdowns a week isn't enough for you, Basic is $40 a year for unlimited breakdowns.`
                    : `If ${WEEKLY_FREE_LIMIT} breakdowns a week isn't enough for you, Plus is ${planPrices().plusYearlyLabel} a year for unlimited breakdowns.`,
            "And one question, if you have a minute: what would make Hanbok worth paying for? Just reply. One line is plenty, and I read every reply myself.",
        ],
        button: { label: 'Install the app', path: '/app' },
        plain: true,
    }),
    // founderPaid: data { plan: 'Plus' | 'Basic' }
    founderPaid: (name, { plan = 'Plus' } = {}) => ({
        subject: 'You can put Hanbok on your phone now',
        intro: `Hi ${name},`,
        paragraphs: [
            `I'm James. I make Hanbok, and I wanted to say thank you for being on ${plan}. It's what keeps Hanbok going.`,
            "Two new things you might like. Hanbok now installs on your phone like an app. It opens full screen from your home screen, with the same account and everything you saved. There's no app store involved, and it takes about 20 seconds.",
            "You can also take a photo of Korean or Japanese text, like a menu or a page of your textbook, and get it broken down. It's the camera button on the Analyze page.",
            "One question, if you have a minute: what's one thing you wish Hanbok did better? Just reply. I read every reply myself.",
        ],
        button: { label: 'Install the app', path: '/app' },
        footer: "You're getting this because you have a Hanbok account.",
        plain: true,
    }),
    // Sent by services/saleEmail.js, once per Lifetime Plus sale.
    // data: { name: 'New Year sale', price: '$149', was: '$199', ends: 'January 2' | null }
    lifetimeSaleFree: (name, { name: sale = 'sale', price, was, ends } = {}) => ({
        subject: `Hanbok Plus for good, ${price} until ${ends || 'the sale ends'}`,
        intro: `Hi ${name},`,
        paragraphs: [
            `It's James from Hanbok. For the ${sale}, Lifetime Plus is ${price} instead of ${was}. You pay once and keep Plus for good: no subscription and nothing to renew.`,
            'Plus gets you unlimited sentence breakdowns, audio for every sentence, text from photos, unlimited flashcards and grammar practice, and 120 minutes a month of speaking practice.',
            ends ? `The sale ends ${ends}.` : 'The sale runs for a few days.',
            "If you have a question about it, just reply. I read every reply.",
        ],
        button: { label: 'Get Lifetime Plus', path: '/pricing#lifetime' },
        footer: "You're getting this because you have a Hanbok account.",
        plain: true,
    }),
    // data: as lifetimeSaleFree, plus plan: 'Plus' | 'Basic'
    lifetimeSalePaid: (name, { name: sale = 'sale', price, was, ends, plan = 'Plus' } = {}) => ({
        subject: `Keep Plus for good: ${price} until ${ends || 'the sale ends'}`,
        intro: `Hi ${name},`,
        paragraphs: [
            `It's James. Thank you for being on ${plan}, it's what keeps Hanbok going.`,
            `For the ${sale}, Lifetime Plus is ${price} instead of ${was}. You pay once and keep Plus for good.`,
            "If you switch, your subscription stops renewing, so you won't be charged for it again, and everything you've saved stays where it is.",
            ends ? `The sale ends ${ends}.` : 'The sale runs for a few days.',
            "If you'd rather stay on your plan, you don't need to do anything. Questions? Just reply.",
        ],
        button: { label: 'Get Lifetime Plus', path: '/pricing#lifetime' },
        footer: "You're getting this because you have a Hanbok account.",
        plain: true,
    }),
    // Sent by services/saleLastDayEmail.js on a sale's last day, to free
    // learners who used Hanbok recently. data: as lifetimeSaleFree, plus
    // closes: 'midnight Eastern time (9 PM Pacific)'
    lifetimeSaleLastDay: (name, { name: sale = 'sale', price, was, closes } = {}) => ({
        subject: `Last day: Lifetime Plus is ${price} until tonight`,
        intro: `Hi ${name},`,
        paragraphs: [
            `It's James from Hanbok. Today is the last day of the ${sale}: Lifetime Plus is ${price} instead of ${was} until tonight at ${closes || 'midnight'}.`,
            'You pay once and keep Plus for good: unlimited sentence breakdowns, audio for every sentence, text from photos, and unlimited flashcards and grammar practice. There is no subscription and nothing to renew.',
            "This is the only reminder I'll send. If you have a question, just reply. I read every reply.",
        ],
        button: { label: 'Get Lifetime Plus', path: '/pricing#lifetime' },
        footer: "You're getting this because you have a Hanbok account.",
        plain: true,
    }),
    // Sent once by services/workbookEmail.js while the workbook's launch price runs.
    // data: { url, sample (free sample link, or null), launch: '$9', after: '$19', separately: '$42', ends: 'January 5' }
    workbookSale: (name, { url, sample, launch = '$9', after = '$19', separately = '$42', ends = 'January 5' } = {}) => ({
        subject: `I made a printable K-drama Korean workbook (${launch} until ${ends})`,
        intro: `Hi ${name},`,
        paragraphs: [
            "It's James from Hanbok. I made something you can print: a workbook of the 90 Korean words you keep hearing in K-dramas, like 사랑해, 오빠 and 대박.",
            'For each word you get what it really means, how polite it is, an example sentence, and lines to practice writing it. Every word has a QR code you can scan to hear it said. Each unit ends with practice and a short scene to read.',
            'It comes as a set with a Hangul writing pack, 90 flashcards and two wall charts on what to call people. 4 PDFs, 123 pages, US Letter.',
            `The whole set is ${launch} until ${ends}. After that it goes to ${after}, and the four PDFs on their own add up to ${separately}.`,
            "If you have a question about it, just reply. I read every reply.",
        ],
        button: { label: 'See the workbook', path: url || 'https://hanbokmaster.gumroad.com/l/kdrama-korean-set' },
        links: sample ? [{ label: 'Or print 18 pages free first', path: sample }] : [],
        footer: "You're getting this because you have a Hanbok account.",
        plain: true,
    }),
    winback: (name) => ({
        subject: "Here's what's new in Hanbok",
        intro: `Hi ${name},`,
        paragraphs: [
            "It's been a little while since you last studied with Hanbok, so I wanted to share what has changed:",
        ],
        list: [
            { title: 'A new design.', body: 'Larger, clearer text and a simpler layout that is easier on the eyes.' },
            { title: 'A grammar review path.', body: 'Grammar from your sentences is gathered in one place so you can review it step by step.', link: { label: 'See My Grammar', path: '/my-grammar' } },
            { title: 'Learn articles.', body: 'Short, plain-language guides to Korean grammar and study habits.', link: { label: 'Read the articles', path: '/learn' } },
        ],
        after: [
            'Your saved sentences and words are still there whenever you want to pick up again.',
        ],
        button: { label: 'Come back to Hanbok', path: '/' },
    }),
};

const COLORS = { primary: '#3D64E8', shadow: '#2645B8', text: '#141833', muted: '#5B6080', border: '#E3E6F0' };

const renderEmail = (type, { name, userId, secret, data }) => {
    if (!COPY[type]) throw new Error(`Unknown lifecycle email type: ${type}`);
    const copy = COPY[type](firstName(name), data);
    const footer = copy.footer || "You're getting this because you have a free Hanbok account.";
    const unsub = unsubscribeUrl(userId, secret);
    const buttonUrl = withUtm(copy.button.path, type);
    const p = `margin:0 0 18px;font-size:18px;line-height:1.6;color:${COLORS.text};`;
    const link = `color:${COLORS.primary};font-weight:bold;`;

    const htmlParagraphs = (items = []) => items.map((t) => `<p style="${p}">${escapeHtml(t)}</p>`).join('\n');
    const htmlList = (copy.list || []).map((item, i) => `
        <p style="${p}"><strong>${i + 1}. ${escapeHtml(item.title)}</strong> ${escapeHtml(item.body)}${item.link
            ? `<br><a href="${escapeHtml(withUtm(item.link.path, type))}" style="${link}">${escapeHtml(item.link.label)}</a>`
            : ''}</p>`).join('\n');

    // plain: looks like a personal email (no logo, no button, no colors), which
    // Gmail is more likely to put in Primary than in Promotions.
    if (copy.plain) {
        const extraLinks = (copy.links || []).map((l) => ({ label: l.label, url: withUtm(l.path, type) }));
        const pp = 'margin:0 0 16px;';
        const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>${escapeHtml(copy.subject)}</title></head>
<body style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#222;">
<div style="max-width:600px;">
<p style="${pp}">${escapeHtml(copy.intro)}</p>
${copy.paragraphs.map((t) => `<p style="${pp}">${escapeHtml(t)}</p>`).join('\n')}
${copy.anchor
    ? `<p style="${pp}"><a href="${escapeHtml(buttonUrl)}" style="font-size:17px;font-weight:bold;">${escapeHtml(copy.button.label)}</a></p>`
    : `<p style="${pp}">${escapeHtml(copy.button.label)}: <a href="${escapeHtml(buttonUrl)}">${escapeHtml(buttonUrl.split('?')[0])}</a></p>`}
${extraLinks.map((l) => `<p style="${pp}">${escapeHtml(l.label)}: <a href="${escapeHtml(l.url)}">${escapeHtml(l.url.split('?')[0])}</a></p>`).join('\n')}
<p style="${pp}">James</p>
<p style="margin:24px 0 0;font-size:12px;color:#888;">${escapeHtml(footer)} ${copy.stop
    ? `<a href="${escapeHtml(copy.stop.url)}" style="color:#888;">${escapeHtml(copy.stop.label)}</a> or <a href="${escapeHtml(unsub)}" style="color:#888;">unsubscribe from all</a>`
    : `<a href="${escapeHtml(unsub)}" style="color:#888;">Unsubscribe</a>`}</p>
</div></body></html>`;
        const text = [
            copy.intro, ...copy.paragraphs,
            `${copy.button.label}: ${buttonUrl}`,
            ...extraLinks.map((l) => `${l.label}: ${l.url}`),
            'James', '--',
            copy.stop ? `${footer} ${copy.stop.label}: ${copy.stop.url} Unsubscribe from all: ${unsub}` : `${footer} Unsubscribe: ${unsub}`,
        ].join('\n\n');
        return {
            subject: copy.subject, html, text,
            // A person's name as the sender, for the notes written as James
            ...(copy.fromName && process.env.EMAIL_USER && { from: `"${copy.fromName}" <${process.env.EMAIL_USER}>` }),
            headers: { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
        };
    }

    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(copy.subject)}</title>
</head>
<body style="margin:0;padding:0;background:#FFFFFF;">
<div style="max-width:600px;margin:0 auto;padding:28px 20px;font-family:Arial,Helvetica,sans-serif;color:${COLORS.text};">
    <p style="margin:0 0 24px;font-size:22px;font-weight:bold;color:${COLORS.primary};">Hanbok</p>
    <p style="${p}">${escapeHtml(copy.intro)}</p>
    ${htmlParagraphs(copy.paragraphs)}
    ${htmlList}
    ${htmlParagraphs(copy.after)}
    <p style="margin:28px 0;">
        <a href="${escapeHtml(buttonUrl)}" style="display:inline-block;background:${COLORS.primary};color:#FFFFFF;font-size:18px;font-weight:bold;text-decoration:none;padding:14px 28px;border-radius:10px;box-shadow:0 4px 0 ${COLORS.shadow};">${escapeHtml(copy.button.label)}</a>
    </p>
    <p style="${p}">${escapeHtml(SIGNATURE)}</p>
    <hr style="border:none;border-top:1px solid ${COLORS.border};margin:28px 0 16px;">
    <p style="margin:0;font-size:15px;line-height:1.6;color:${COLORS.muted};">
        ${escapeHtml(footer)}
        <a href="${escapeHtml(unsub)}" style="color:${COLORS.muted};">Unsubscribe from these emails</a>.
        You'll still get account emails like password resets.
    </p>
</div>
</body>
</html>`;

    const textList = (copy.list || []).map((item, i) =>
        `${i + 1}. ${item.title} ${item.body}${item.link ? `\n   ${item.link.label}: ${withUtm(item.link.path, type)}` : ''}`);
    const text = [
        copy.intro,
        ...copy.paragraphs,
        ...textList,
        ...(copy.after || []),
        `${copy.button.label}: ${buttonUrl}`,
        SIGNATURE,
        '--',
        `${footer} Unsubscribe: ${unsub}`,
    ].join('\n\n');

    return {
        subject: copy.subject,
        html,
        text,
        headers: {
            'List-Unsubscribe': `<${unsub}>`,
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        },
    };
};

// ---------- DB layer (thin) ----------

const getDb = () => require('../database').getDb();

const USER_PROJECTION = {
    userId: 1, name: 1, email: 1, verified: 1, googleId: 1, tier: 1,
    dateCreated: 1, emailPrefs: 1, lifecycleEmails: 1, onboarding: 1, timeZone: 1,
};

// Base filter for users who could get any lifecycle email (refined by skipReason)
const baseUserFilter = () => ({
    tier: { $not: { $gt: 0 } },
    email: { $type: 'string' },
    'emailPrefs.marketing': { $ne: false },
});
// The next email goes to every plan (see isEligibleForNext)
const userFilterFor = (type) => {
    if (type !== 'next') return baseUserFilter();
    const { tier, ...rest } = baseUserFilter();
    return rest;
};

// Sentence count and last sentence date per user, for the given userIds
const sentenceStats = async (db, userIds) => {
    if (userIds.length === 0) return new Map();
    const rows = await db.collection('sentences').aggregate([
        { $match: { userId: { $in: userIds } } },
        { $group: { _id: '$userId', count: { $sum: 1 }, last: { $max: '$dateCreated' }, lang: { $last: '$originalLanguage' } } },
    ]).toArray();
    return new Map(rows.map((r) => [r._id, r]));
};

// Returns { limit, next, day3, winback } (arrays of users) of who qualifies now.
const findCandidates = async (db, now = new Date()) => {
    const weekStart = getPreviousSunday();
    const users = db.collection('users');

    // limit: anyone at the weekly cap this week
    const limitDocs = await db.collection('rate_limits').find({
        identifierType: 'userId',
        weekStartDate: { $gte: weekStart },
        weekSentences: { $gte: WEEKLY_FREE_LIMIT },
    }).project({ identifier: 1, weekSentences: 1, weekStartDate: 1 }).toArray();
    const rateByUser = new Map(limitDocs.map((d) => [Number(d.identifier), d]));
    const limitUsers = rateByUser.size === 0 ? [] : await users.find({
        ...baseUserFilter(),
        userId: { $in: [...rateByUser.keys()] },
    }).project(USER_PROJECTION).toArray();
    const limit = limitUsers.filter((u) => isEligibleForLimit(u, rateByUser.get(u.userId), now, weekStart));

    // next: accounts 20-72 hours old with 0 or 1 analyses, any plan
    const nextUsers = await users.find({
        ...userFilterFor('next'),
        dateCreated: { $gte: new Date(now - 72 * 60 * 60 * 1000), $lte: new Date(now - 20 * 60 * 60 * 1000) },
        'lifecycleEmails.next': { $exists: false },
    }).project(USER_PROJECTION).toArray();
    const nextStats = await sentenceStats(db, nextUsers.map((u) => u.userId));
    // Their one breakdown so far, for the email about their own sentence
    const oneIds = nextUsers.filter((u) => (nextStats.get(u.userId)?.count || 0) === 1).map((u) => u.userId);
    const firstDocs = oneIds.length === 0 ? [] : await db.collection('sentences').find(
        { userId: { $in: oneIds } },
        { projection: { userId: 1, text: 1, publicId: 1, sentenceId: 1, 'analysis.components': 1 } },
    ).toArray();
    const firstByUser = new Map(firstDocs.map((d) => [d.userId, d]));
    const firstFor = (userId) => {
        const doc = firstByUser.get(userId);
        const key = doc && (doc.publicId || doc.sentenceId);
        if (!doc || !doc.text || key == null) return null;
        return { text: doc.text, key: String(key), words: keepWordsFrom(doc.analysis?.components) };
    };
    const next = nextUsers
        // Asked for a line every morning (services/morningEmails.js): that email does this job
        .filter((u) => !(u.onboarding?.state === 'done' && u.onboarding.morningEmail === true))
        .filter((u) => isEligibleForNext(u, nextStats.get(u.userId)?.count || 0, now))
        .map((u) => {
            const count = nextStats.get(u.userId)?.count || 0;
            // Their own line for today when they set up a plan, else a stock one
            const planLine = lineFor(u, now);
            const sentence = planLine ? { lang: planLine.lang, text: planLine.text, en: planLine.en } : nextSentenceFor(u.userId, nextStats.get(u.userId)?.lang);
            return { ...u, emailData: { count, sentence, paid: (u.tier || 0) > 0, first: count === 1 ? firstFor(u.userId) : null } };
        });

    // day3: accounts created 3-7 days ago that haven't had it
    const day3Users = await users.find({
        ...baseUserFilter(),
        dateCreated: { $gte: new Date(now - 7 * DAY_MS), $lte: new Date(now - 3 * DAY_MS) },
        'lifecycleEmails.day3': { $exists: false },
    }).project(USER_PROJECTION).toArray();
    const day3Stats = await sentenceStats(db, day3Users.map((u) => u.userId));
    const day3Eligible = day3Users.filter((u) => isEligibleForDay3(u, day3Stats.get(u.userId)?.count || 0, now));
    // Their latest breakdown, for the link back to it
    const lastDocs = day3Eligible.length === 0 ? [] : await db.collection('sentences').find(
        { userId: { $in: day3Eligible.map((u) => u.userId) } },
        { projection: { userId: 1, text: 1, publicId: 1, sentenceId: 1, dateCreated: 1 } },
    ).toArray();
    const lastByUser = new Map();
    for (const d of lastDocs) {
        const seen = lastByUser.get(d.userId);
        if (!seen || new Date(d.dateCreated) > new Date(seen.dateCreated)) lastByUser.set(d.userId, d);
    }
    const lastFor = (userId) => {
        const doc = lastByUser.get(userId);
        const key = doc && (doc.publicId || doc.sentenceId);
        return doc && doc.text && key != null ? { text: doc.text, key: String(key) } : null;
    };
    const day3 = day3Eligible.map((u) => ({ ...u, emailData: { lang: day3Stats.get(u.userId)?.lang || 'ko', last: lastFor(u.userId) } }));

    // winback: users whose latest sentence in the last 60 days is 14+ days old
    const recent = await db.collection('sentences').aggregate([
        { $match: { userId: { $ne: null }, dateCreated: { $gte: new Date(now - 60 * DAY_MS) } } },
        { $group: { _id: '$userId', last: { $max: '$dateCreated' } } },
        { $match: { last: { $lte: new Date(now - 14 * DAY_MS) } } },
    ]).toArray();
    const winbackUsers = recent.length === 0 ? [] : await users.find({
        ...baseUserFilter(),
        userId: { $in: recent.map((r) => r._id) },
        'lifecycleEmails.winback': { $exists: false },
    }).project(USER_PROJECTION).toArray();
    const winbackStats = await sentenceStats(db, winbackUsers.map((u) => u.userId));
    const winback = winbackUsers.filter((u) => {
        const stats = winbackStats.get(u.userId);
        return stats && isEligibleForWinback(u, stats.count, stats.last, now);
    });

    return { limit, next, day3, winback };
};

// Which copy went out, kept on the user (lifecycleVersions.<type>) so the
// metrics snapshot can compare versions. Types not listed are version 1.
const COPY_VERSIONS = { day3: 2 };

// Atomically marks the email as sent. Returns true only for the run that wins
// the claim; the filter repeats the skip rules so a just-upgraded or
// just-unsubscribed user is never claimed.
const claimSend = async (db, userId, type, now) => {
    const notYetSent = type === 'limit'
        ? { $or: [
            { 'lifecycleEmails.limit': { $exists: false } },
            { 'lifecycleEmails.limit': { $lt: new Date(now - LIMIT_COOLDOWN_DAYS * DAY_MS) } },
        ] }
        : { [`lifecycleEmails.${type}`]: { $exists: false } };
    const result = await db.collection('users').updateOne(
        { userId, ...userFilterFor(type), ...notYetSent },
        { $set: { [`lifecycleEmails.${type}`]: now, ...(COPY_VERSIONS[type] && { [`lifecycleVersions.${type}`]: COPY_VERSIONS[type] }) } }
    );
    return result.modifiedCount === 1;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// One pass: claim and send up to `cap` emails. `send` is injectable for tests.
const runLifecycleEmails = async ({
    db = getDb(),
    now = new Date(),
    cap = RUN_CAP,
    delayMs = SEND_DELAY_MS,
    secret = getUnsubscribeSecret(),
    send,
    types = enabledTypes(),
} = {}) => {
    const summary = { limit: 0, next: 0, day3: 0, winback: 0, failed: 0, skipped: 0 };
    const candidates = await findCandidates(db, now);

    let sendMail = send;
    if (!sendMail) {
        const { createTransporter } = require('../utils/emailService');
        const transporter = createTransporter();
        await transporter.verify();
        sendMail = (mail) => transporter.sendMail({ from: `"Hanbok Study" <${process.env.EMAIL_USER}>`, ...mail });
    }

    const emailedThisRun = new Set(); // one lifecycle email per user per run
    let sent = 0;
    for (const type of types) {
        for (const user of candidates[type]) {
            if (sent >= cap) break;
            if (emailedThisRun.has(user.userId)) { summary.skipped++; continue; }
            const previous = sentAt(user, type);
            if (!(await claimSend(db, user.userId, type, now))) { summary.skipped++; continue; }
            emailedThisRun.add(user.userId);
            sent++;
            try {
                const mail = renderEmail(type, { name: user.name, userId: user.userId, secret, data: user.emailData });
                await sendMail({ to: user.email, ...mail });
                summary[type]++;
            } catch (error) {
                summary.failed++;
                console.error(`Lifecycle email ${type} to user ${user.userId} failed:`, error.message);
                // Release the claim so it can be retried on a later run
                await db.collection('users').updateOne(
                    { userId: user.userId },
                    previous
                        ? { $set: { [`lifecycleEmails.${type}`]: previous } }
                        : { $unset: { [`lifecycleEmails.${type}`]: '', [`lifecycleVersions.${type}`]: '' } }
                ).catch(() => {});
            }
            if (delayMs > 0) await sleep(delayMs);
        }
    }
    return summary;
};

// Admin preview: who would get each email right now, plus the rendered emails.
const previewLifecycleEmails = async ({ db = getDb(), now = new Date() } = {}) => {
    const candidates = await findCandidates(db, now);
    const secret = getUnsubscribeSecret() || 'preview-secret-not-configured';
    const result = { enabled: isEnabled(), types: enabledTypes(), secretConfigured: !!getUnsubscribeSecret(), counts: {}, samples: {}, emails: {} };
    for (const type of EMAIL_TYPES) {
        result.counts[type] = candidates[type].length;
        result.samples[type] = candidates[type].slice(0, 5).map((u) => ({ userId: u.userId, name: u.name }));
        const data = type === 'next' ? { count: 1, sentence: nextSentenceFor(0, 'ko') }
            : type === 'day3' ? { lang: 'ko', last: { text: '저는 주말마다 도서관에서 한국어를 공부해요.', key: 'sample' } }
            : undefined;
        const { subject, html } = renderEmail(type, { name: 'Alex', userId: 0, secret, data });
        result.emails[type] = { subject, html };
    }
    // The day-after email for someone with one breakdown: about their own sentence
    result.emails.nextOwn = (({ subject, html }) => ({ subject, html }))(renderEmail('next', { name: 'Alex', userId: 0, secret, data: SAMPLE_NEXT_OWN }));
    // The trial emails (services/trialEmails.js), with sample numbers
    const sample = { sentences: 14, words: 22, offer: { percentOff: 40, duration: 'once', endsAt: new Date(now.getTime() + 72 * 60 * 60 * 1000).toISOString() } };
    for (const type of ['trialEnding', 'trialEnded', 'freeWeek']) {
        const { subject, html } = renderEmail(type, { name: 'Alex', userId: 0, secret, data: sample });
        result.emails[type] = { subject, html };
    }
    // The review reminder (services/reviewEmails.js)
    result.emails.review = (({ subject, html }) => ({ subject, html }))(renderEmail('review', {
        name: 'Alex', userId: 0, secret,
        data: { language: 'Korean', due: 8, words: ['밤', '잠', '오늘', '보다', '자다'], first: { word: '밤', sentence: '밤에 잠이 안 와요.' }, path: '/cards', stopUrl: `${SITE_URL}/api/email/review-off?u=0&t=preview` },
    }));
    // The one-time founder email (services/founderEmail.js), in each version
    const founder = {
        founderFree: ['founderFree', { trialEligible: true }],
        founderFreeAfterTrial: ['founderFree', { trialEligible: false }],
        founderPaid: ['founderPaid', { plan: 'Plus' }],
    };
    for (const [key, [type, data]] of Object.entries(founder)) {
        const { subject, html } = renderEmail(type, { name: 'Alex', userId: 0, secret, data });
        result.emails[key] = { subject, html };
    }
    // The Lifetime Plus sale email (services/saleEmail.js), with sample numbers
    const { SAMPLE_SALE } = require('./saleEmail');
    const { SAMPLE_LAST_DAY } = require('./saleLastDayEmail');
    for (const [type, data] of [['lifetimeSaleFree', SAMPLE_SALE], ['lifetimeSalePaid', { ...SAMPLE_SALE, plan: 'Plus' }], ['lifetimeSaleLastDay', SAMPLE_LAST_DAY]]) {
        const { subject, html } = renderEmail(type, { name: 'Alex', userId: 0, secret, data });
        result.emails[type] = { subject, html };
    }
    // The workbook launch email (services/workbookEmail.js)
    const { SAMPLE_WORKBOOK } = require('./workbookEmail');
    result.emails.workbookSale = (({ subject, html }) => ({ subject, html }))(renderEmail('workbookSale', { name: 'Alex', userId: 0, secret, data: SAMPLE_WORKBOOK }));
    return result;
};

// ---------- test send ----------

const SAMPLE_NEXT_OWN = {
    count: 1,
    sentence: nextSentenceFor(3, 'ko'),
    first: {
        text: '저는 주말마다 도서관에서 한국어를 공부해요.',
        key: 'sample',
        words: [{ word: '도서관', meaning: 'library' }, { word: '공부하다', meaning: 'to study' }],
    },
};

// Every email a new learner can get in their first weeks, with sample data.
// The streak email is in as a control: it is the one people do click.
const NEW_USER_TEST = [
    ['next', SAMPLE_NEXT_OWN],
    ['next', { count: 0, sentence: nextSentenceFor(0, 'ko') }],
    ['day3', { lang: 'ko', last: { text: '저는 주말마다 도서관에서 한국어를 공부해요.', key: 'sample' } }],
    ['limit', undefined],
    ['review', { language: 'Korean', due: 8, words: ['도서관', '잠', '오늘', '보다', '자다'], first: { word: '도서관', sentence: '저는 주말마다 도서관에서 한국어를 공부해요.' }, path: '/cards', stopUrl: `${SITE_URL}/api/email/review-off?u=0&t=test` }],
    ['morning', { line: { text: '오늘 날씨가 좋네요.', en: "The weather's nice today.", lang: 'ko' }, stopUrl: `${SITE_URL}/api/email/morning-off?u=0&t=test` }],
    ['streak', { streak: 3, sentence: { text: '오늘 뭐 해요?', gist: 'What are you doing today?' } }],
];

// Admin: sends each of them to one address (the admin's own) to see which
// inbox tab they land in. Marks nothing as sent and works with the flags off.
const sendNewUserEmailTest = async ({ to, userId = 0, name = 'James', secret = getUnsubscribeSecret(), send } = {}) => {
    if (!send && process.env.EMAIL_ENABLED !== 'true') throw new Error('EMAIL_ENABLED is not true');
    if (!secret) throw new Error('No unsubscribe secret configured');
    let sendMail = send;
    if (!sendMail) {
        const { createTransporter } = require('../utils/emailService');
        const transporter = createTransporter();
        sendMail = (mail) => transporter.sendMail({ from: `"Hanbok Study" <${process.env.EMAIL_USER}>`, ...mail });
    }
    const subjects = [];
    for (const [type, data] of NEW_USER_TEST) {
        const mail = renderEmail(type, { name, userId, secret, data });
        await sendMail({ to, ...mail, subject: `[test] ${mail.subject}` });
        subjects.push(`${type}: ${mail.subject}`);
    }
    return { sent: subjects.length, subjects };
};

// ---------- unsubscribe route ----------

const unsubscribePage = (message) => `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Hanbok emails</title></head>
<body style="margin:0;background:#FFFFFF;font-family:Arial,Helvetica,sans-serif;color:${COLORS.text};">
<div style="max-width:560px;margin:60px auto;padding:0 20px;">
<p style="font-size:22px;font-weight:bold;color:${COLORS.primary};">Hanbok</p>
<p style="font-size:20px;line-height:1.6;">${escapeHtml(message)}</p>
<p style="font-size:18px;"><a href="${SITE_URL}" style="color:${COLORS.primary};">Back to Hanbok</a></p>
</div></body></html>`;

// GET (link click) and POST (one-click List-Unsubscribe) both land here
const handleUnsubscribe = async (req, res) => {
    const source = { ...(req.body || {}), ...req.query };
    const userId = parseInt(source.u, 10);
    const secret = getUnsubscribeSecret();
    if (!Number.isInteger(userId) || !verifyUnsubscribeToken(userId, source.t, secret)) {
        return res.status(400).type('html').send(unsubscribePage('This unsubscribe link is not valid. Please email admin@hanbokstudy.com and we will remove you by hand.'));
    }
    try {
        await getDb().collection('users').updateOne(
            { userId },
            { $set: { 'emailPrefs.marketing': false, 'emailPrefs.updatedAt': new Date() } }
        );
        res.type('html').send(unsubscribePage("You're unsubscribed. We won't send you any more of these emails. You'll still get account emails like password resets."));
    } catch (error) {
        console.error('Unsubscribe failed:', error);
        res.status(500).type('html').send(unsubscribePage('Something went wrong. Please try the link again in a minute.'));
    }
};

// ---------- scheduler ----------

// Starts the hourly run. With the switch off nothing is queried or sent.
const startLifecycleEmailScheduler = () => {
    if (!isEnabled()) {
        if (process.env.LIFECYCLE_EMAILS_ENABLED === 'true') {
            console.warn('Lifecycle emails: LIFECYCLE_EMAILS_ENABLED is set but EMAIL_ENABLED or the unsubscribe secret is missing; not starting.');
        }
        return null;
    }
    let running = false;
    const tick = async () => {
        if (running || !isEnabled()) return;
        running = true;
        try {
            const s = await runLifecycleEmails();
            console.log(`Lifecycle emails: sent limit=${s.limit} next=${s.next} day3=${s.day3} winback=${s.winback} failed=${s.failed} skipped=${s.skipped}`);
        } catch (error) {
            console.error('Lifecycle email run failed:', error);
        } finally {
            running = false;
        }
    };
    const first = setTimeout(tick, FIRST_RUN_DELAY_MS);
    const interval = setInterval(tick, RUN_INTERVAL_MS);
    console.log(`Lifecycle emails: scheduler started (hourly), types=${enabledTypes().join(',')}`);
    return { stop: () => { clearTimeout(first); clearInterval(interval); } };
};

module.exports = {
    EMAIL_TYPES,
    COPY_VERSIONS,
    sendNewUserEmailTest,
    WEEKLY_FREE_LIMIT,
    getUnsubscribeSecret,
    isEnabled,
    enabledTypes,
    signUnsubscribeToken,
    verifyUnsubscribeToken,
    unsubscribeUrl,
    skipReason,
    isEligibleForLimit,
    isEligibleForNext,
    nextSentenceFor,
    keepWordsFrom,
    isEligibleForDay3,
    isEligibleForWinback,
    withUtm,
    renderEmail,
    findCandidates,
    claimSend,
    runLifecycleEmails,
    previewLifecycleEmails,
    handleUnsubscribe,
    unsubscribePage,
    startLifecycleEmailScheduler,
};
