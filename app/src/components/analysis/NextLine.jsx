'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { trialCardShows } from '@/components/analysis/TrialCard';
import { useLanguage } from '@/contexts/LanguageContext';
import { track } from '@/lib/analytics';
import { inputScript, lengthBucket } from '@/lib/inputScript';
import { breakdownsLeft, nextLineIdea, nextLinePlaceholder } from '@/lib/nextLine';
import { OWN_LINE_MAX, queueBreakdown } from '@/lib/onboarding';
import styles from '@/styles/components/sentenceanalyzer/nextsteps.module.scss';

// Right after a breakdown: a box for the learner's next sentence, one they
// found themselves. It starts in the analyzer, like every other try box.
// language: the language of the sentence they just read.
export default function NextLine({ language, where }) {
    const { user } = useAuth();
    const { language: current, setLanguage } = useLanguage();
    const router = useRouter();
    const id = useId();
    const ref = useRef(null);
    const [text, setText] = useState('');
    const lang = language || current || 'ko';
    // The trial card right below opens with the same count
    const left = trialCardShows(user) ? '' : breakdownsLeft(user);

    useEffect(() => {
        const el = ref.current;
        if (!el || typeof IntersectionObserver === 'undefined') return;
        const observer = new IntersectionObserver((entries) => {
            if (entries.some((e) => e.isIntersecting)) {
                track('next_line_view', { where });
                observer.disconnect();
            }
        }, { threshold: 0.5 });
        observer.observe(el);
        return () => observer.disconnect();
    }, [where]);

    const run = () => {
        const line = text.trim();
        if (!line) return;
        track('next_line_run', { where, lang, script: inputScript(line), length: lengthBucket(line) });
        if (lang !== current) setLanguage(lang);
        queueBreakdown(line);
        router.push('/analyze');
    };

    return (
        <form ref={ref} className={styles.nextLine} onSubmit={(e) => { e.preventDefault(); run(); }}>
            <h3 className={styles.nextLineTitle}>Got a line of your own?</h3>
            <label htmlFor={id} className={styles.nextLineIdea}>{nextLineIdea(lang, user?.onboarding?.reasons)}</label>
            <textarea
                id={id}
                className={styles.nextLineInput}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                    // Not while an IME is still putting a syllable together
                    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        run();
                    }
                }}
                rows={2}
                maxLength={OWN_LINE_MAX}
                enterKeyHint="go"
                placeholder={nextLinePlaceholder(lang)}
            />
            <button type="submit" className={styles.nextLineButton} disabled={!text.trim()}>Break it down</button>
            {left && <p className={styles.nextLineLeft}>{left}</p>}
        </form>
    );
}
