'use client';
import { useId, useState } from 'react';
import { useParts } from './PartsContext';
import { Rich } from './Bits';
import styles from '@/styles/components/tutorParts.module.scss';

// The learner writes their own sentence and Horang marks it in his next reply.
export default function WritePart({ part }) {
    const { language, send, canSend } = useParts();
    const [text, setText] = useState('');
    const [sent, setSent] = useState(false);
    const id = useId();
    const submit = (e) => {
        e.preventDefault();
        if (text.trim().length < 2 || !canSend || sent) return;
        setSent(true);
        send(text.trim(), 'write');
    };
    return (
        <form className={`${styles.part} ${styles.write}`} onSubmit={submit}>
            <label className={styles.ask} htmlFor={id}>Your turn</label>
            <p className={styles.goal}><Rich>{part.ask}</Rich></p>
            {part.use && <p className={styles.useThis}>Use <b lang={language}>{part.use}</b></p>}
            <textarea
                id={id}
                rows={2}
                lang={language}
                value={text}
                maxLength={300}
                placeholder={part.hint || ''}
                disabled={sent}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) submit(e); }}
            />
            <div className={styles.writeRow}>
                <button type="submit" className={styles.go} disabled={text.trim().length < 2 || !canSend || sent}>{sent ? 'Sent' : 'Check it'}</button>
            </div>
        </form>
    );
}
