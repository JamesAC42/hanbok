'use client';
import pricingStyles from '@/styles/components/pricing.module.scss';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { resources } from '@/translations';
import { pricingTabTitle } from '@/lib/pricingTitle';
import { track } from '@/lib/analytics';
import { cameFrom } from '@/lib/cameFrom';
import { PRICE_IDS, PLAN_BY_PRICE_ID, rememberCheckout } from '@/lib/checkout';
import { loginHref, rememberNext } from '@/lib/anonSentences';
import { PLAN_PRICES, BASIC_FOR_SALE, monthlyOfferPrice, dealYearlyPrice, formatPrice, dealAmountLabel, dealDurationLabel, dealEndsLabel, countdownLabel } from '@/lib/plans';
import ContentPage from '@/components/ContentPage';
import Dashboard from '@/components/Dashboard';
import Mascot from '@/components/Mascot';
import Footer from '@/components/Footer';
import SwitchPlanSheet from '@/components/SwitchPlanSheet';
import { isPlayStoreApp } from '@/lib/pwa';
import appBase from '@/styles/pages/extension.module.scss';

const PLAN_NAMES = ['Free', 'Basic', 'Plus'];

// Inside the Play Store app nothing is sold (Google Play requires its own
// billing for in-app purchases). People who subscribed on the website keep
// their plan here.
const PlayAppPlans = ({ user }) => (
    <div className={appBase.page}>
        <div className={appBase.content}>
            <section className={appBase.hero}>
                <Mascot pose="wave" size={130} className={appBase.heroMascot} />
                <div className={appBase.heroText}>
                    <span className={appBase.eyebrow}>Your plan</span>
                    <h1>Plans aren&apos;t sold in the app</h1>
                    <p>
                        {user
                            ? `You're on ${PLAN_NAMES[user.tier] || 'Free'}. Everything in your plan works here, the same as on the website.`
                            : 'Sign in with your Hanbok account and everything in your plan works here, the same as on the website.'}
                    </p>
                    {!user && (
                        <div className={appBase.heroActions}>
                            <a href={loginHref(false)} className={`${appBase.installButton} ${appBase.installBig}`} onClick={() => rememberNext()}>Sign in</a>
                        </div>
                    )}
                </div>
            </section>
        </div>
    </div>
);

// "Monday, November 2"
const carryOverLabel = (iso) => new Date(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

// Live price IDs are in lib/checkout.js.
//test
// const PRICE_IDS = {
//     BASIC_UPGRADE: 'price_1QtEdrDv6kE7GatabIZ21Odt',
//     AUDIO_PACK: 'price_1QtEdODv6kE7GataOemGLYiK',
//     MONTHLY_SUB: 'price_1QtEcWDv6kE7Gata4QDYmETm'
// };


const PRICING = PLAN_PRICES;

const REVIEWS = [
    {
        name: "/u/Brief_Brush_8680", 
        text: "This is such an amazing website and by far the korean best translation tool I ever came across.",
        rating: 5
    },
    {
        name: "/u/FuriaDC",
        text: "Oh my god! It's exactly what I need!!",
        rating: 5
    },
    {
        name: "Isabelle D.",
        text: "Fantastic website and very helpful for translations and explanations!",
        rating: 5
    },
];

const FAQ_ITEMS = [
    {
        question: "What if I'm not satisfied?",
        answer: "We offer a no-questions-asked 30-day refund policy. Just email us if you're not happy with the service."
    },
    {
        question: "Can I cancel anytime?",
        answer: "Yes, you can cancel your subscription at any time. You will continue to have access to premium features until the end of your billing period."
    },
    {
        id: 'student',
        question: "Do you offer student discounts?",
        answer: "We keep our prices as low as possible to be accessible to everyone, so we don't offer additional discounts at this time."
    }
];


// Which email brought them (utm_campaign on email links, e.g. lifetimeSaleFree /
// lifetimeSalePaid), kept for the visit so a checkout started after a reload
// still counts. Lets the sale email be read by free vs paying accounts.
const FROM_KEY = 'hanbok_pricing_from';
const emailCampaign = () => {
    try {
        const params = new URLSearchParams(window.location.search);
        const campaign = params.get('utm_source') === 'email' ? params.get('utm_campaign') : null;
        if (campaign && /^[A-Za-z0-9_-]{1,40}$/.test(campaign)) sessionStorage.setItem(FROM_KEY, campaign);
        return sessionStorage.getItem(FROM_KEY) || undefined;
    } catch {
        return undefined;
    }
};

const Pricing = () => {
    const { user, loading: authLoading } = useAuth();
    // Public shell on the server and while auth is still loading (user is null).
    // Dashboard only after hydration, once a signed-in user is known.
    // The page body stays a child either way — never an empty stand-in.
    const isPublic = !user;
    const Shell = user ? Dashboard : ContentPage;
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    // Yearly is the better deal for anyone who sticks with it, so it's shown first.
    const [isYearly, setIsYearly] = useState(true);
    const [studentOffer, setStudentOffer] = useState(null);
    const [trialOffer, setTrialOffer] = useState(null);
    const [dealOffer, setDealOffer] = useState(null);
    // Cheap first month of Plus right after the no-card trial
    const [monthlyOffer, setMonthlyOffer] = useState(null);
    // On the no-card trial: when billing would start if they pick a plan now.
    const [carryOverEnd, setCarryOverEnd] = useState(null);
    // Lifetime Plus while the server has LIFETIME_PRICE_ID: { priceId, amount, sale, owned }
    const [lifetimeOffer, setLifetimeOffer] = useState(null);
    const [now, setNow] = useState(() => Date.now());
    const [openFaqIndex, setOpenFaqIndex] = useState(null);
    const [playApp, setPlayApp] = useState(false);
    // A payer who picked another plan: switch it in place (components/SwitchPlanSheet).
    const [switchTo, setSwitchTo] = useState(null);
    useEffect(() => {
        if (authLoading || !user) return;
        const wanted = new URLSearchParams(window.location.search).get('switch');
        if (wanted && PLAN_BY_PRICE_ID[wanted]) setSwitchTo(wanted);
    }, [authLoading, user]);
    useEffect(() => { setPlayApp(isPlayStoreApp()); }, []);
    // Links that quote the monthly price (the unfinished-checkout email) open on it.
    useEffect(() => {
        if (new URLSearchParams(window.location.search).get('billing') === 'monthly') setIsYearly(false);
    }, []);
    const { t, nativeLanguage } = useLanguage();
    // Newer lines fall back to English until they're translated.
    const tl = (key, fallback) => { const value = t(key); return !value || value === key ? fallback : value; };

    useEffect(() => {
        document.title = pricingTabTitle(nativeLanguage, resources);
    }, [nativeLanguage]);

    // `came`: the part of the site they were on just before.
    const came = useRef(null);
    useEffect(() => {
        came.current ??= cameFrom('/pricing');
        track('pricing_view', { from: emailCampaign(), came: came.current });
    }, []);

    // Who is looking, once we know. A separate event, so pricing_view still
    // counts people who leave before that and compares with older numbers.
    const counted = useRef(false);
    useEffect(() => {
        if (authLoading || counted.current) return;
        counted.current = true;
        const who = !user ? 'signedOut' : user.tier >= 2 ? 'plus' : user.tier === 1 ? 'basic' : user.plusCardTrialDays > 0 ? 'freeCanTrial' : 'free';
        track('pricing_viewer', { who, came: came.current });
    }, [authLoading, user]);

    useEffect(() => {
        if (authLoading) return;
        fetch('/api/pricing/offer', { credentials: 'include' })
            .then((res) => res.json())
            .then((data) => {
                setStudentOffer(data?.student?.enabled ? data.student : null);
                setTrialOffer(data?.trial?.eligible && data.trial.days > 0 ? data.trial : null);
                setDealOffer(data?.deal?.eligible ? data.deal : null);
                setCarryOverEnd(data?.trialCarryOver?.endsAt || null);
                setLifetimeOffer(data?.lifetime?.priceId ? data.lifetime : null);
                const monthly = data?.monthly?.eligible ? data.monthly : null;
                setMonthlyOffer(monthly);
                // Lead with the small first step when there is one.
                if (monthly) setIsYearly(false);
            })
            .catch(() => { setStudentOffer(null); setTrialOffer(null); setDealOffer(null); setCarryOverEnd(null); });
    }, [authLoading, user]);

    // Ticks the lifetime sale countdown.
    useEffect(() => {
        if (!lifetimeOffer?.sale?.endsAt) return undefined;
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, [lifetimeOffer?.sale?.endsAt]);

    // Scroll to #lifetime once the section exists (it renders after the offer loads).
    useEffect(() => {
        if (lifetimeOffer && window.location.hash === '#lifetime') {
            document.getElementById('lifetime')?.scrollIntoView({ block: 'start' });
        }
    }, [lifetimeOffer]);

    const faqItems = FAQ_ITEMS.map((item) => item.id === 'student' && studentOffer
        ? { ...item, answer: `Yes. Sign in with your school email (one ending in .edu, .ac.uk, .ac.kr, .edu.au and so on) and ${studentOffer.percent}% off is applied automatically at checkout, on monthly and yearly plans.` }
        : item);

    const handlePurchase = async (priceId, planName) => {
        const plan = planName || PLAN_BY_PRICE_ID[priceId] || 'unknown';
        track('checkout_start', { plan, loggedIn: !!user, trial: !!trialOffer && plan.startsWith('PLUS_SUBSCRIPTION'), carryOver: !!carryOverEnd, from: emailCampaign() });
        if (!user) {
            // Sign up first, then checkout continues on its own (components/ResumeCheckout).
            rememberCheckout(priceId, { lifetime: plan === 'LIFETIME' });
            rememberNext();
            router.push(loginHref(true));
            return;
        }

        setLoading(true);
        try {
            const response = await fetch('/api/create-checkout-session', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ priceId, source: 'pricing' }),
                credentials: 'include'
            });

            const data = await response.json();
            // Already pays: change that plan instead of a second subscription.
            if (response.status === 409 && data?.code === 'has_subscription') setSwitchTo(priceId);
            else if (data?.url) window.location.href = data.url;
        } catch (error) {
            console.error('Error creating checkout session:', error);
        } finally {
            setLoading(false);
        }
    };

    const getPriceInfo = (plan) => {
        const pricing = PRICING[plan];
        if (!pricing) return null;

        const monthlyPrice = pricing.monthly;
        const yearlyTotal = pricing.yearly;
        const savings = Math.round(((monthlyPrice * 12) - yearlyTotal) * 100) / 100;
        const discountPercentage = Math.round((savings / (monthlyPrice * 12)) * 100);

        return {
            monthlyPrice,
            yearlyTotal,
            savings,
            discountPercentage
        };
    };

    const getPriceId = (plan) => {
        if (plan === 'basic') {
            return isYearly ? PRICE_IDS.BASIC_SUBSCRIPTION_YEARLY : PRICE_IDS.BASIC_SUBSCRIPTION;
        } else if (plan === 'plus') {
            return isYearly ? PRICE_IDS.PLUS_SUBSCRIPTION_YEARLY : PRICE_IDS.PLUS_SUBSCRIPTION;
        }
        return null;
    };

    const toggleFaq = (index) => {
        setOpenFaqIndex(openFaqIndex === index ? null : index);
    };

    const renderStars = (rating) => {
        return Array.from({ length: 5 }, (_, i) => (
            <span key={i} className={`${pricingStyles.star} ${i < rating ? pricingStyles.filled : ''}`}>★</span>
        ));
    };

    const renderPlanPrice = (plan) => {
        const amount = isYearly ? PRICING[plan].yearly : PRICING[plan].monthly;
        const firstMonth = !isYearly && plan === 'plus' ? monthlyOfferPrice(monthlyOffer) : null;
        if (firstMonth !== null) {
            return (
                <>
                    <p className={pricingStyles.dealWas}>
                        <s>{formatPrice(amount)}</s> <span>your trial-end price</span>
                    </p>
                    <div className={pricingStyles.planPrice}>
                        <span className={pricingStyles.currency}>{t('pricing.pricing.currency')}</span>
                        <span className={pricingStyles.amount}>{formatPrice(firstMonth).slice(1)}</span>
                        <span className={pricingStyles.period}>first month</span>
                    </div>
                    <p className={pricingStyles.perMonth}>
                        {`then ${formatPrice(amount)} a month, cancel anytime. ${dealEndsLabel(monthlyOffer) || ''}`.trim()}
                    </p>
                </>
            );
        }
        const info = getPriceInfo(plan);
        const dealPrice = isYearly ? dealYearlyPrice(plan, dealOffer) : null;
        if (dealPrice !== null) {
            return (
                <>
                    <p className={pricingStyles.dealWas}>
                        <s>{formatPrice(amount)}/year</s> <span>{dealAmountLabel(dealOffer)}</span>
                    </p>
                    <div className={pricingStyles.planPrice}>
                        <span className={pricingStyles.currency}>{t('pricing.pricing.currency')}</span>
                        <span className={pricingStyles.amount}>{formatPrice(dealPrice).slice(1)}</span>
                        <span className={pricingStyles.period}>/year</span>
                    </div>
                    <p className={pricingStyles.perMonth}>
                        {`${formatPrice(Math.round(dealPrice / 12 * 100) / 100)} a month, ${dealDurationLabel(dealOffer)}`}
                    </p>
                </>
            );
        }
        return (
            <>
                <div className={pricingStyles.planPrice}>
                    <span className={pricingStyles.currency}>{t('pricing.pricing.currency')}</span>
                    <span className={pricingStyles.amount}>{amount}</span>
                    <span className={pricingStyles.period}>{isYearly ? '/year' : '/month'}</span>
                </div>
                {isYearly && info && (
                    <>
                        <p className={pricingStyles.perMonth}>
                            {`${t('pricing.pricing.currency')}${(info.yearlyTotal / 12).toFixed(2)} a month, billed once a year`}
                        </p>
                        <p className={pricingStyles.priceNote}>
                            {`${t('pricing.badges.save')} ${t('pricing.pricing.currency')}${formatPrice(info.savings).slice(1)}`}
                        </p>
                    </>
                )}
            </>
        );
    };

    if (playApp) return <Shell><PlayAppPlans user={user} /></Shell>;

    return (
        <Shell>
            <div className={`${pricingStyles.pricingPage} ${isPublic ? pricingStyles.publicPage : ''}`}>

                {/* Hero Section */}
                <div className={pricingStyles.pricingHero}>
                    <Mascot pose="hero" size={120} motion="bob" className={pricingStyles.heroMascot} />
                    <div className={pricingStyles.heroText}>
                        <h1 className={pricingStyles.heroTitle}>{t('pricing.title')}</h1>
                        <p className={pricingStyles.heroSubtitle}>{t('pricing.subtitle')}</p>
                    </div>
                </div>

                {/* Billing Toggle */}
                <div className={pricingStyles.billingToggle}>
                    <div className={pricingStyles.toggleContainer} role="group" aria-label="Billing period">
                        <button
                            type="button"
                            className={`${pricingStyles.toggleOption} ${!isYearly ? pricingStyles.active : ''}`}
                            aria-pressed={!isYearly}
                            onClick={() => setIsYearly(false)}
                        >
                            {t('pricing.billing.monthly')}
                        </button>
                        <button
                            type="button"
                            className={`${pricingStyles.toggleOption} ${isYearly ? pricingStyles.active : ''}`}
                            aria-pressed={isYearly}
                            onClick={() => setIsYearly(true)}
                        >
                            {t('pricing.billing.yearly')}
                            <span className={pricingStyles.saveBadge}>{t('pricing.billing.saveUp')}</span>
                        </button>
                    </div>
                </div>

                {studentOffer?.eligible && (
                    <p className={pricingStyles.studentBanner} role="status">
                        <strong>Student price:</strong> {studentOffer.percent}% off any plan, applied at checkout.
                    </p>
                )}
                {studentOffer && !studentOffer.eligible && studentOffer.schoolEmail && (
                    <p className={pricingStyles.studentBanner} role="status">
                        Verify your school email to get {studentOffer.percent}% off as a student.
                    </p>
                )}

                {dealOffer && (
                    <p className={pricingStyles.dealBanner} role="status">
                        <strong>{dealAmountLabel(dealOffer)} yearly plans</strong>
                        {' '}{dealDurationLabel(dealOffer)}, applied at checkout.
                        {dealEndsLabel(dealOffer) && <> {dealEndsLabel(dealOffer)}.</>}
                        {!isYearly && (
                            <button type="button" className={pricingStyles.dealSwitch} onClick={() => setIsYearly(true)}>
                                See yearly prices
                            </button>
                        )}
                    </p>
                )}

                {/* Main Subscription Plans */}
                <section id="pricing-plans" className={pricingStyles.mainPlansSection}>
                    <div className={`${pricingStyles.mainPlansContainer} ${BASIC_FOR_SALE ? '' : pricingStyles.twoPlans}`}>

                        {/* Free Plan (Anchor) */}
                        <div className={`${pricingStyles.planCard} ${pricingStyles.freePlan}`}>
                            <div className={pricingStyles.planHeader}>
                                <h3 className={pricingStyles.planName}>{t('pricing.plans.free')}</h3>
                                <div className={pricingStyles.planPrice}>
                                    <span className={pricingStyles.currency}>{t('pricing.pricing.currency')}</span>
                                    <span className={pricingStyles.amount}>0</span>
                                    <span className={pricingStyles.period}>/month</span>
                                </div>
                            </div>
                            <ul className={pricingStyles.planFeatures}>
                                <li>{t('pricing.features.free.analyses')}</li>
                                <li>{t('pricing.features.free.conversations')}</li>
                                <li>{t('pricing.features.free.limitations')}</li>
                                <li>{tl('pricing.features.free.grammar', 'Save 20 grammar points, 5 practice questions a day')}</li>
                                <li>{tl('pricing.features.free.speak', '5 minutes a week of speaking practice with Horang and Sora')}</li>
                                <li>{t('pricing.features.free.support')}</li>
                            </ul>
                            <button
                                className={`${pricingStyles.planButton} ${pricingStyles.freeButton}`}
                                onClick={() => router.push('/analyze')} // Assuming Free plan just means using the app without sub
                            >
                                {t('pricing.planButtons.stayFree')}
                            </button>
                        </div>

                        {/* Plus Plan (Hero) */}
                        <div className={`${pricingStyles.planCard} ${pricingStyles.plusPlan}`}>
                            <div className={pricingStyles.popularBadge}>{t('pricing.badges.mostPopular')}</div>
                            <div className={pricingStyles.planHeader}>
                                <h3 className={pricingStyles.planName}>
                                    {t('pricing.plans.plus')} <span aria-hidden="true">👑</span>
                                </h3>
                                {renderPlanPrice('plus')}
                                <p className={pricingStyles.subText}>{t('pricing.features.plus.subtext')}</p>
                            </div>
                            <ul className={pricingStyles.planFeatures}>
                                <li><strong>{t('pricing.features.plus.unlimited')}</strong></li>
                                <li>{tl('pricing.features.plus.grammar', 'Unlimited grammar practice and Horangi lessons')}</li>
                                <li>{tl('pricing.features.plus.speak', '120 minutes a month of speaking practice')}</li>
                                <li>{t('pricing.features.plus.audio')}</li>
                                <li>{t('pricing.features.plus.image')}</li>
                                <li>{t('pricing.features.plus.support')}</li>
                            </ul>
                            <button
                                className={`${pricingStyles.planButton} ${pricingStyles.plusButton}`}
                                onClick={() => handlePurchase(getPriceId('plus'))}
                                disabled={loading}
                            >
                                {loading ? 'Processing...' : trialOffer ? `Try Plus free for ${trialOffer.days} days` : carryOverEnd ? 'Keep Plus' : t('pricing.planButtons.getPlus')}
                            </button>
                            {/* One wrapper so the card keeps its 4 subgrid rows; a 5th child would overlap the 4th. */}
                            <div className={pricingStyles.planFootnote}>
                                {carryOverEnd && (
                                    <p className={pricingStyles.trialNote}>
                                        {`You won't be charged until ${carryOverLabel(carryOverEnd)}, when your free ${user?.plusGiftEndsAt ? 'Plus' : 'trial'} ends. Cancel before then and you pay nothing.`}
                                    </p>
                                )}
                                {trialOffer && (
                                    <p className={pricingStyles.trialNote}>
                                        {studentOffer?.eligible
                                            ? `Free for ${trialOffer.days} days, then your student price. Cancel before then and you pay nothing.`
                                            : isYearly && dealOffer
                                            ? `Free for ${trialOffer.days} days, then ${formatPrice(dealYearlyPrice('plus', dealOffer))} for ${dealDurationLabel(dealOffer)}. Cancel before then and you pay nothing.`
                                            : `Free for ${trialOffer.days} days, then ${t('pricing.pricing.currency')}${isYearly ? PRICING.plus.yearly : PRICING.plus.monthly}${isYearly ? ' a year' : ' a month'}. Cancel before then and you pay nothing.`}
                                    </p>
                                )}
                                <p className={pricingStyles.guaranteeText}>{t('pricing.badges.guarantee')}</p>
                            </div>
                        </div>

                        {/* Basic Plan: only while it's for sale (BASIC_FOR_SALE) */}
                        {BASIC_FOR_SALE && (
                        <div className={`${pricingStyles.planCard} ${pricingStyles.basicPlan}`}>
                            <div className={pricingStyles.planHeader}>
                                <h3 className={pricingStyles.planName}>{t('pricing.plans.basic')}</h3>
                                {renderPlanPrice('basic')}
                            </div>
                            <ul className={pricingStyles.planFeatures}>
                                <li>{t('pricing.features.basic.analyses')}</li>
                                <li>{t('pricing.features.basic.extendedText')}</li>
                                <li>{t('pricing.features.basic.conversations')}</li>
                                <li>{t('pricing.features.basic.saves')}</li>
                                <li>{tl('pricing.features.basic.grammar', 'Unlimited grammar practice and Horangi lessons')}</li>
                                <li>{tl('pricing.features.basic.speak', '60 minutes a month of speaking practice')}</li>
                                <li>{t('pricing.features.basic.support')}</li>
                            </ul>
                            <button
                                className={`${pricingStyles.planButton} ${pricingStyles.basicButton}`}
                                onClick={() => handlePurchase(getPriceId('basic'))}
                                disabled={loading}
                            >
                                {loading ? 'Processing...' : t('pricing.planButtons.getBasic')}
                            </button>
                            {carryOverEnd && (
                                <p className={pricingStyles.trialNote}>
                                    {`Billing starts ${carryOverLabel(carryOverEnd)}, when your free ${user?.plusGiftEndsAt ? 'Plus' : 'trial'} ends.`}
                                </p>
                            )}
                        </div>
                        )}
                    </div>
                </section>

                {lifetimeOffer && (() => {
                    const sale = lifetimeOffer.sale;
                    const left = sale?.endsAt ? countdownLabel(sale.endsAt, now) : '';
                    const saleOn = sale && (!sale.endsAt || left);
                    const price = saleOn ? sale.price : lifetimeOffer.amount;
                    return (
                        <section id="lifetime" className={pricingStyles.lifetimeSection}>
                            <div className={pricingStyles.lifetimeCard}>
                                <div className={pricingStyles.lifetimeMain}>
                                    {saleOn && (
                                        <p className={pricingStyles.lifetimeSale}>
                                            {sale.name || 'Sale'}{left ? <> ends in <span className={pricingStyles.lifetimeClock}>{left}</span></> : null}
                                        </p>
                                    )}
                                    <h2 className={pricingStyles.lifetimeTitle}>Lifetime Plus</h2>
                                    <p className={pricingStyles.lifetimeDek}>Pay once and keep Plus. No subscription, nothing to cancel.</p>
                                    <div className={pricingStyles.lifetimePrice}>
                                        {saleOn && <s>{formatPrice(lifetimeOffer.amount)}</s>}
                                        <b>{formatPrice(price)}</b>
                                        <span>one time</span>
                                    </div>
                                </div>
                                <div className={pricingStyles.lifetimeSide}>
                                    <ul className={pricingStyles.lifetimeList}>
                                        <li>Everything in Plus, including features we add later</li>
                                        <li>About {Math.round(price / PRICING.plus.yearly * 10) / 10} years of Plus at the yearly price, then free from there</li>
                                        <li>{t('pricing.badges.guarantee')}</li>
                                    </ul>
                                    {lifetimeOffer.owned || user?.lifetime ? (
                                        <p className={pricingStyles.lifetimeOwned}>You have lifetime Plus. Thank you.</p>
                                    ) : (
                                        <button
                                            className={`${pricingStyles.planButton} ${pricingStyles.lifetimeButton}`}
                                            onClick={() => handlePurchase(lifetimeOffer.priceId, 'LIFETIME')}
                                            disabled={loading}
                                        >
                                            {loading ? 'Processing...' : `Get lifetime Plus for ${formatPrice(price)}`}
                                        </button>
                                    )}
                                    {!lifetimeOffer.owned && !user?.lifetime && user?.tier > 0 && !user?.plusTrialEndsAt && (
                                        <p className={pricingStyles.trialNote}>Already subscribed? Your plan stops renewing when you buy, so you're never charged twice.</p>
                                    )}
                                </div>
                            </div>
                        </section>
                    );
                })()}

                {/* Why Upgrade Section */}
                <section className={pricingStyles.whyUpgradeSection}>
                    <h2 className={pricingStyles.sectionTitle}>{t('pricing.whyUpgrade.title')}</h2>
                    <div className={pricingStyles.whyUpgradeGrid}>
                        <div className={`${pricingStyles.whyUpgradeCard} ${pricingStyles.tintRead}`}>
                            <img className={pricingStyles.whyUpgradeArt} src="/images/topics/drama.webp" alt="" width="160" height="133" loading="lazy" />
                            <h3>{t('pricing.whyUpgrade.read.title')}</h3>
                            <p>{t('pricing.whyUpgrade.read.desc')}</p>
                        </div>
                        <div className={`${pricingStyles.whyUpgradeCard} ${pricingStyles.tintUnd}`}>
                            <img className={pricingStyles.whyUpgradeArt} src="/images/topics/compose-new.webp" alt="" width="160" height="141" loading="lazy" />
                            <h3>{t('pricing.whyUpgrade.write.title')}</h3>
                            <p>{t('pricing.whyUpgrade.write.desc')}</p>
                        </div>
                        <div className={`${pricingStyles.whyUpgradeCard} ${pricingStyles.tintKeep}`}>
                            <img className={pricingStyles.whyUpgradeArt} src="/images/topics/why-photo.webp" alt="" width="160" height="125" loading="lazy" />
                            <h3>{t('pricing.whyUpgrade.image.title')}</h3>
                            <p>{t('pricing.whyUpgrade.image.desc')}</p>
                        </div>
                    </div>
                </section>

                {/* Reviews / Social Proof */}
                <section className={pricingStyles.reviewsSection}>
                    <div className={pricingStyles.reviewBubbles}>
                        {REVIEWS.map((review, index) => (
                            <div key={index} className={pricingStyles.reviewBubble}>
                                <div className={pricingStyles.reviewStars} aria-label={`${review.rating} out of 5 stars`}>
                                    {renderStars(review.rating)}
                                </div>
                                <p className={pricingStyles.reviewText}>"{review.text}"</p>
                                <p className={pricingStyles.reviewAuthor}>{review.name}</p>
                            </div>
                        ))}
                    </div>
                </section>

                {/* FAQ Section */}
                <section className={pricingStyles.faqSection}>
                    <h2 className={pricingStyles.sectionTitle}>Frequently Asked Questions</h2>
                    <div className={pricingStyles.faqContainer}>
                        {faqItems.map((item, index) => (
                            <div key={index} className={`${pricingStyles.faqItem} ${openFaqIndex === index ? pricingStyles.open : ''}`}>
                                <button
                                    className={`${pricingStyles.faqQuestion} ${openFaqIndex === index ? pricingStyles.active : ''}`}
                                    onClick={() => toggleFaq(index)}
                                    aria-expanded={openFaqIndex === index}
                                >
                                    <span>{item.question}</span>
                                    <span className={pricingStyles.faqToggle} aria-hidden="true">{openFaqIndex === index ? '−' : '+'}</span>
                                </button>
                                {openFaqIndex === index && (
                                    <div className={pricingStyles.faqAnswer}>
                                        <p>{item.answer}</p>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </section>

                {/* Final CTA / Footer Replacement */}
                <section className={pricingStyles.finalCtaSection}>
                    <div className={pricingStyles.finalCtaContent}>
                        <Mascot pose="celebrate" size={96} className={pricingStyles.finalCtaMascot} />
                        <h2>{t('pricing.finalCta.title')}</h2>
                        <button
                            className={pricingStyles.finalCtaButton}
                            onClick={() => document.getElementById('pricing-plans').scrollIntoView({ behavior: 'smooth' })}
                        >
                            {t('pricing.finalCta.button')}
                        </button>
                    </div>
                </section>

            </div>
            {isPublic && <Footer />}
            {switchTo && <SwitchPlanSheet priceId={switchTo} onClose={() => setSwitchTo(null)} />}
        </Shell>
    );
};

export default Pricing;
