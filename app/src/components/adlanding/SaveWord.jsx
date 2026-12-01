'use client';
import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { usePopup } from '@/contexts/PopupContext';
import { addWord } from '@/api/words';
import { queuePendingSave } from '@/lib/pendingSaves';
import { track } from '@/lib/analytics';
import styles from '@/styles/pages/adlanding.module.scss';

// "Save to flashcards" for the headline word on a phrase page. Signed-out
// visitors get the sign-up popup, and the word is saved once they finish.
export default function SaveWord({ ko, en, lang = 'ko' }) {
    const { user } = useAuth();
    const { showLoginRequiredPopup } = usePopup();
    const [state, setState] = useState(null);

    const save = async () => {
        if (!user) {
            queuePendingSave({ ko, en, lang });
            track('seo_save_click', { page: window.location.pathname, spot: 'hero' });
            showLoginRequiredPopup('save-word', { word: ko, meaning: en });
            return;
        }
        setState('saving');
        try {
            const res = await addWord({ originalWord: ko, translatedWord: en, originalLanguage: lang, translationLanguage: 'en' });
            setState(res.reachedLimit ? 'limit' : 'saved');
        } catch {
            setState(null);
        }
    };

    return (
        <button type="button" className={styles.saveWord} onClick={save} disabled={state === 'saving' || state === 'saved'}>
            {state === 'saved' ? '✓ Saved' : state === 'limit' ? 'Deck full' : state === 'saving' ? 'Saving…' : <>+ Save <span lang={lang}>{ko}</span></>}
        </button>
    );
}
