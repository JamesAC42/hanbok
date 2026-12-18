'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Mascot from '@/components/Mascot';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { track } from '@/lib/analytics';
import { fetchToday, isOnboardingLang, langName, openOnboarding, queueBreakdown, reasonsPhrase } from '@/lib/onboarding';
import styles from '@/styles/components/plancards.module.scss';

// Home cards for the first-run plan (components/onboarding): a way back into
// the questions while they're unanswered, then the lines for today.

export const PlanSetupCard = () => {
    const { language } = useLanguage();
    useEffect(() => { track('plan_setup_card_view'); }, []);
    return (
        <section className={`${styles.card} ${styles.setup}`} aria-labelledby="plan-setup-heading">
            <Mascot pose="wave" size={76} />
            <div className={styles.setupText}>
                <h2 id="plan-setup-heading" className={styles.title}>Set up your plan</h2>
                <p>Three quick questions, then {langName(language)} lines picked for you, free to break down.</p>
            </div>
            <button type="button" className={styles.primary} onClick={() => { track('plan_setup_card_click'); openOnboarding('home_card'); }}>
                Let&apos;s go
            </button>
        </section>
    );
};

export const TodayLinesCard = ({ recent }) => {
    const { user } = useAuth();
    const { language, setLanguage } = useLanguage();
    const router = useRouter();
    const [today, setToday] = useState(null);
    const plan = user?.onboarding;

    useEffect(() => {
        let cancelled = false;
        fetchToday()
            .then((data) => { if (!cancelled && data?.success) setToday(data.today); })
            .catch(() => {});
        return () => { cancelled = true; };
    }, [plan?.goal, plan?.lang, plan?.level]);

    useEffect(() => {
        if (today?.lines?.length) track('todays_lines_view', { day: today.day, lines: today.lines.length });
    }, [today]);

    if (!today?.lines?.length) return null;

    const doneTexts = new Set((recent || []).filter((r) => r.type === 'sentence').map((r) => (r.text || '').trim()));
    const doneCount = today.lines.filter((l) => doneTexts.has(l.text)).length;

    const run = (line, i) => {
        track('todays_lines_run', { day: today.day, index: i });
        if (line.lang && line.lang !== language) setLanguage(line.lang);
        queueBreakdown(line.text);
        router.push('/analyze');
    };

    return (
        <section className={`${styles.card} ${styles.today}`} aria-labelledby="todays-lines-heading">
            <div className={styles.todayHead}>
                <div>
                    <span className={styles.day}>Day {today.day + 1}</span>
                    <h2 id="todays-lines-heading" className={styles.title}>
                        {today.lines.length === 1 ? 'Your line today' : 'Your lines today'}
                    </h2>
                </div>
                {today.lines.length > 1 && (
                    <span className={styles.count}>{doneCount} of {today.lines.length} done</span>
                )}
            </div>
            <ul className={styles.lines}>
                {today.lines.map((line, i) => {
                    const done = doneTexts.has(line.text);
                    return (
                        <li key={line.text}>
                            <button type="button" className={`${styles.line} ${done ? styles.done : ''}`} onClick={() => run(line, i)}>
                                <span className={styles.lineText}>
                                    <strong lang={line.lang}>{line.text}</strong>
                                    <small>{line.en}{line.reason ? ` · from ${reasonsPhrase(line.lang, [line.reason])}` : ''}</small>
                                </span>
                                <span className={styles.go}>{done ? 'Again' : 'Break it down'}</span>
                            </button>
                        </li>
                    );
                })}
            </ul>
            <p className={styles.note}>Free with your plan. These don&apos;t use your weekly breakdowns.</p>
        </section>
    );
};

// Which plan card, if any, Home shows for this learner right now.
export const usePlanCard = () => {
    const { user } = useAuth();
    const { language } = useLanguage();
    const plan = user?.onboarding;
    if (!plan || !isOnboardingLang(language)) return null;
    if (plan.ask) return 'setup';
    if (plan.state === 'done' && plan.lang === language) return 'today';
    return null;
};
