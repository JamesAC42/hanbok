'use client';
import { useEffect } from 'react';
import useSheetSwipe from '@/hooks/useSheetSwipe';
import Icon from './Icons';
import styles from '@/styles/pages/tutor.module.scss';

// A side column on wide screens. On narrower ones it opens over the chat:
// chats from the left, the notebook from the bottom, where a swipe down closes it.
export default function Panel({ side, title, open, onClose, children }) {
    const ref = useSheetSwipe(open && side === 'notebook', onClose);

    useEffect(() => {
        if (!open) return undefined;
        const onKey = (e) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, onClose]);

    return (
        <>
            {open && <div className={`${styles.scrim} ${styles[`${side}Scrim`]}`} onClick={onClose} aria-hidden="true" />}
            <aside ref={ref} className={`${styles[side]} ${open ? styles.open : ''}`} aria-label={title}>
                <div className={styles.panelHead}>
                    <h2>{title}</h2>
                    <button type="button" className={styles.panelClose} onClick={onClose} aria-label={`Close ${title.toLowerCase()}`}><Icon name="close" /></button>
                </div>
                {children}
            </aside>
        </>
    );
}
