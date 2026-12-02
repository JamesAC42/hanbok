'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
import { composeEvent } from '@/lib/composeEvents';
import { composeExample } from '@/lib/composeExamples';
import InterstitialFrame from './InterstitialFrame';
import styles from '@/styles/components/interstitials.module.scss';

const languageLabel = (code) => {
    try { return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) || 'Korean'; } catch { return 'Korean'; }
};

// One-time announcement of Compose for signed-in learners who haven't opened it.
// The picture is a graded answer, so the popup shows what you get.
const ComposeInterstitial = ({ onClose, onAction, free }) => {
    const { language } = useLanguage();
    const name = languageLabel(language || 'ko');
    const ex = composeExample(language);
    const right = ex?.options.find((o) => o.right).p;

    useEffect(() => { composeEvent('announcement_view'); }, []);
    const close = () => { composeEvent('announcement_dismiss'); onClose(); };
    const go = () => { composeEvent('promo_click', { where: 'announcement' }); onAction('try'); onClose(); };

    return (
        <InterstitialFrame labelledBy="compose-interstitial-title" onClose={close} tone="compose">
            <div className={styles.split}>
                <div className={styles.splitText}>
                    <span className={`${styles.pill} ${styles.pillCompose}`}>New</span>
                    <h2 id="compose-interstitial-title" className={styles.title}>Write {name} yourself and get it graded</h2>
                    <p className={styles.subtitle}>
                        Compose gives you a sentence in your own language. You write it in {name} and see your mistakes fixed a few seconds later.
                    </p>
                    <ul className={styles.points}>
                        <li><span aria-hidden="true">✓</span>Every answer is marked: what was right, what to fix and why</li>
                        <li><span aria-hidden="true">✓</span>Sentences are written for your level and use words you saved</li>
                        <li><span aria-hidden="true">✓</span>Type your answer or say it out loud</li>
                    </ul>
                    <div className={styles.actions}>
                        <Link href="/compose?from=announcement" className={styles.primary} onClick={go}>
                            Write your first sentence
                        </Link>
                        <button type="button" className={styles.secondary} onClick={close}>Not now</button>
                    </div>
                    {free && <p className={styles.speakFine}>Free accounts get a few graded answers every week.</p>}
                </div>
                <div className={styles.composeArt} aria-hidden="true">
                    <img src={`/images/compose/${language === 'ja' ? 'ja' : 'ko'}-phone.webp`} alt="" />
                    {ex && <div className={styles.composeDemo}>
                        <span className={styles.composeDemoLabel}>Write this in {name}</span>
                        <p className={styles.composeDemoNative}>{ex.native}</p>
                        <span className={styles.composeDemoLabel}>Your answer</span>
                        <p className={styles.composeDemoAnswer}>{ex.lead}<mark>{ex.noun}{ex.wrong}</mark>{ex.after}</p>
                        <p className={styles.composeDemoFix}>
                            <s>{ex.noun}{ex.wrong}</s><i>→</i><b>{ex.noun}{right}</b>
                            <small>{ex.why}</small>
                        </p>
                    </div>}
                </div>
            </div>
        </InterstitialFrame>
    );
};

export default ComposeInterstitial;
