'use client';
import { MaterialSymbolsDelete } from '@/components/icons/Delete';
import styles from '@/styles/pages/tutor.module.scss';

const when = (date) => {
    const d = new Date(date);
    const days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86400000);
    if (days <= 0) return 'Today';
    if (days === 1) return 'Yesterday';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

// Past chats, and how many the plan has left this month.
export default function ChatList({ chats, current, limits, block, onNew, onOpen, onRemove, t }) {
    const month = limits?.monthlyConversations;
    return (
        <>
            <button type="button" className={styles.newChat} onClick={onNew} disabled={!!block && !current}>{t('tutor.newChat')}</button>
            {month?.total > 0 && (
                <div className={styles.month}>
                    <p><b>{Math.max(0, month.total - month.used)}</b> of {month.total} new chats left this month</p>
                    <div><i style={{ width: `${Math.min(100, (month.used / month.total) * 100)}%` }} /></div>
                </div>
            )}
            {chats === null ? (
                <p className={styles.quiet}>{t('tutor.loadingConversations')}</p>
            ) : chats.length === 0 ? (
                <p className={styles.quiet}>{t('tutor.noConversations')}</p>
            ) : (
                <ul className={styles.chatList}>
                    {chats.map((c) => (
                        <li key={c.conversationId} className={c.conversationId === current?.conversationId ? styles.chatOn : ''}>
                            <button type="button" className={styles.chatOpen} onClick={() => onOpen(c.conversationId)}>
                                <b>{c.title}</b>
                                {c.sentence?.text && <span className={styles.chatAbout} lang={c.sentence.originalLanguage}>{c.sentence.text}</span>}
                                <small>{when(c.lastUpdated)}</small>
                            </button>
                            <button type="button" className={styles.chatDelete} onClick={() => onRemove(c.conversationId)} aria-label={`${t('tutor.deleteConversation')}: ${c.title}`} title={t('tutor.deleteConversation')}>
                                <MaterialSymbolsDelete />
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </>
    );
}
