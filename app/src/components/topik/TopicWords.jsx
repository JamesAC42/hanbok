'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { usePopup } from '@/contexts/PopupContext';
import { addWord } from '@/api/words';
import { queuePendingSave } from '@/lib/pendingSaves';
import { track } from '@/lib/analytics';
import styles from '@/styles/pages/topik.module.scss';

// One topic of a TOPIK word list. The word cards are server HTML passed in as children;
// this only adds the "Save these 20 words" button and listens for the
// "Break it down" buttons inside the cards (data-sentence).
export default function TopicWords({ words, level, topic, children }) {
    const router = useRouter();
    const { user } = useAuth();
    const { setLanguage } = useLanguage();
    const { showLoginRequiredPopup } = usePopup();
    const [state, setState] = useState(null); // null | 'saving' | 'saved' | 'limit'
    const [count, setCount] = useState(0);
    const source = 'topik_words';

    const save = async () => {
        track('topik_words_save', { level, topic, signedIn: user ? 1 : 0 });
        if (!user) {
            // Queued in reverse so the first word of the list ends up first.
            [...words].reverse().forEach((w) => queuePendingSave({ ko: w.ko, en: w.en, lang: 'ko' }));
            showLoginRequiredPopup('save-word', { count: words.length });
            return;
        }
        setState('saving');
        let done = 0;
        let full = false;
        for (const w of words) {
            try {
                // eslint-disable-next-line no-await-in-loop
                const res = await addWord({ originalWord: w.ko, translatedWord: w.en, originalLanguage: 'ko', translationLanguage: 'en' });
                if (res?.reachedLimit) { full = true; break; }
                done += 1;
                setCount(done);
            } catch { /* keep going with the rest */ }
        }
        setState(full ? 'limit' : 'saved');
    };

    const onClick = (e) => {
        const sentence = e.target.closest('[data-sentence]')?.dataset.sentence;
        if (!sentence) return;
        setLanguage('ko');
        try {
            localStorage.setItem('pendingAnalysis', sentence);
            localStorage.setItem('pendingAnalysisRun', '1');
        } catch { /* private mode: the analyzer opens empty */ }
        track('seo_try', { source, own: 0 });
        router.push('/analyze');
    };

    return (
        <div onClick={onClick}>
            {children}
            <div className={styles.saveBar}>
                {state === 'limit' ? (
                    <p>{count > 0 ? `Saved ${count}. ` : ''}Your free flashcards are full. <Link href="/pricing">Plus has no limit</Link>.</p>
                ) : state === 'saved' ? (
                    <p>{count} words are in your flashcards. <Link href="/cards">Review them</Link></p>
                ) : (
                    <>
                        <button type="button" className={styles.saveButton} onClick={save} disabled={state === 'saving'}>
                            {state === 'saving' ? `Saving ${count} of ${words.length}` : `Save these ${words.length} words`}
                        </button>
                        <p>They come back as flashcards right before you&apos;d forget them.</p>
                    </>
                )}
            </div>
        </div>
    );
}
