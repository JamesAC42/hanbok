'use client';
import Link from 'next/link';
import Tiger from '@/components/Tiger';
import { useLanguage } from '@/contexts/LanguageContext';
import { track } from '@/lib/analytics';
import { SENTENCE_STARTERS, startersFor } from '@/content/tutor/starters';
import styles from '@/styles/pages/tutor.module.scss';

export const translationOf = (sentence) => {
    const text = sentence?.analysis?.sentence?.translation || sentence?.analysis?.translation;
    return typeof text === 'string' ? text : '';
};

// A blank chat: six kinds of question to start from, or four about the
// sentence they came from.
export default function Start({ language, languageName, sentence, blocked, onAsk, onFill }) {
    const { t } = useLanguage();
    const cards = sentence ? SENTENCE_STARTERS : startersFor(language, languageName);
    return (
        <div className={styles.start}>
            {sentence ? (
                <div className={styles.about}>
                    <Tiger pose="teach" size={92} label="" />
                    <p className={styles.aboutText} lang={sentence.originalLanguage}>{sentence.text}</p>
                    {translationOf(sentence) && <p className={styles.aboutMeaning}>{translationOf(sentence)}</p>}
                </div>
            ) : (
                <>
                    <Tiger pose="wave" size={132} label="" className={styles.startArt} />
                    <h1>{t('tutor.intro.title')}</h1>
                </>
            )}
            <div className={`${styles.starters} ${sentence ? styles.startersFour : ''}`}>
                {cards.map((s) => (
                    <button
                        key={s.id}
                        type="button"
                        data-tone={s.tone}
                        disabled={blocked}
                        onClick={() => {
                            track('tutor_starter', { id: s.id, language });
                            if (s.fill) onFill(s.fill); else onAsk(s.q);
                        }}
                    >
                        <strong>{s.title}</strong>
                        <span>{s.show}</span>
                    </button>
                ))}
            </div>
        </div>
    );
}

// A free account with no sentence to talk about can't start a blank chat, so
// this says how to start one instead of showing a dead input box.
export function FreeStart({ trialDays, onTrial }) {
    return (
        <div className={styles.start}>
            <Tiger pose="teach" size={120} label="" className={styles.startArt} />
            <h1>Ask Horang about a sentence</h1>
            <p className={styles.freeText}>
                On the free plan, chats start from a breakdown. Break down a sentence, then tap
                Ask Horangi under it. Your chats show up here.
            </p>
            <div className={styles.freeButtons}>
                <Link href="/analyze" className={styles.freeMain} onClick={() => track('tutor_free_start', { pick: 'analyze' })}>
                    Break down a sentence
                </Link>
                {trialDays > 0 ? (
                    <button type="button" className={styles.freePlus} onClick={onTrial}>Try Plus free for {trialDays} days</button>
                ) : (
                    <Link href="/pricing" className={styles.freePlus} onClick={() => track('tutor_free_start', { pick: 'pricing' })}>
                        Ask about anything with Plus
                    </Link>
                )}
            </div>
            {trialDays > 0 && (
                <p className={styles.quiet}>Plus lets you start a blank chat about anything. Cancel before the {trialDays} days are up and you pay nothing.</p>
            )}
        </div>
    );
}
