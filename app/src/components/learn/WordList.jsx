'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { usePopup } from '@/contexts/PopupContext';
import { addWord } from '@/api/words';
import { queuePendingSave } from '@/lib/pendingSaves';
import { track } from '@/lib/analytics';
import styles from '@/styles/pages/learn.module.scss';

// A vocabulary list where every word has its own Save button.
// items: [{ ko, rom, en, note, href? }]; with href the word links to its phrase page.
// saveLabel: wording for the Save button (the phrase pages' answer card says more).
const WordList = ({ items, lang = 'ko', saveLabel = 'Save' }) => {
    const { user } = useAuth();
    const { showLoginRequiredPopup } = usePopup();
    const [saved, setSaved] = useState({});

    const save = async (item) => {
        if (!user) {
            queuePendingSave({ ko: item.ko, en: item.en, lang });
            track('seo_save_click', { page: window.location.pathname });
            showLoginRequiredPopup('save-word', { word: item.ko, meaning: item.en });
            return;
        }
        setSaved((s) => ({ ...s, [item.ko]: 'saving' }));
        try {
            const res = await addWord({ originalWord: item.ko, translatedWord: item.en, originalLanguage: lang, translationLanguage: 'en' });
            setSaved((s) => ({ ...s, [item.ko]: res.reachedLimit ? 'limit' : 'saved' }));
        } catch {
            setSaved((s) => ({ ...s, [item.ko]: null }));
        }
    };

    return (
        <ol className={styles.wordList}>
            {items.map((item) => {
                const state = saved[item.ko];
                return (
                    <li key={item.ko} className={styles.wordItem}>
                        <div className={styles.wordHead}>
                            {item.href
                                ? (
                                    <Link href={item.href} className={styles.wordLink}>
                                        <span className={styles.wordKo} lang={lang}>{item.ko}</span>
                                        <span className={styles.wordRom}>{item.rom}</span>
                                    </Link>
                                )
                                : (
                                    <>
                                        <span className={styles.wordKo} lang={lang}>{item.ko}</span>
                                        <span className={styles.wordRom}>{item.rom}</span>
                                    </>
                                )}
                            <button
                                type="button"
                                className={styles.saveButton}
                                onClick={() => save(item)}
                                disabled={state === 'saving' || state === 'saved'}
                            >
                                {state === 'saved' ? 'Saved' : state === 'limit' ? 'Deck full' : state === 'saving' ? '...' : saveLabel}
                            </button>
                        </div>
                        <p className={styles.wordEn}>{item.en}</p>
                        {item.note && <p className={styles.wordNote}>{item.note}</p>}
                    </li>
                );
            })}
        </ol>
    );
};

export default WordList;
