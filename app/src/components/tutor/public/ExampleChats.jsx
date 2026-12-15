'use client';
import { useState } from 'react';
import Tiger from '@/components/Tiger';
import MarkdownRenderer from '@/components/MarkdownRenderer';
import { track } from '@/lib/analytics';
import { TUTOR_EXAMPLES } from '@/content/tutor/examples';
import styles from '@/styles/pages/tutorlanding.module.scss';

// Saved Horang conversations, follow-ups included, so a visitor can read a
// whole answer before asking their own. Every example sentence in a reply
// opens in the analyzer, same as on the Tutor page.
export default function ExampleChats() {
    const [openId, setOpenId] = useState(TUTOR_EXAMPLES[0].id);
    const open = TUTOR_EXAMPLES.find((e) => e.id === openId) || TUTOR_EXAMPLES[0];

    const pick = (id) => {
        setOpenId(id);
        track('tutor_example_open', { id });
    };

    return (
        <div className={styles.examples}>
            <div className={styles.exampleTabs} role="tablist" aria-label="Example questions">
                {TUTOR_EXAMPLES.map((e) => (
                    <button
                        key={e.id}
                        type="button"
                        role="tab"
                        aria-selected={e.id === openId}
                        aria-controls="tutor-example"
                        className={`${styles.exampleTab} ${e.id === openId ? styles.exampleTabOn : ''}`}
                        onClick={() => pick(e.id)}
                    >
                        <small>{e.language}</small>
                        <span lang={e.lang}>{e.label}</span>
                    </button>
                ))}
            </div>
            <div className={`${styles.chat} ${styles.exampleChat}`} id="tutor-example" role="tabpanel">
                <div className={styles.chatHead}>
                    <Tiger pose="head" size={40} label="" className={styles.chatAvatar} />
                    <div className={styles.chatWho}>
                        <strong>Horang</strong>
                        <span>{open.language} · {open.turns.length === 1 ? '1 question' : `${open.turns.length} questions`}</span>
                    </div>
                </div>
                <div className={styles.chatBody} key={open.id}>
                    {open.turns.map((t, i) => (
                        <div key={i} className={styles.turn}>
                            <div className={`${styles.msgRow} ${styles.msgMe}`}>
                                <div className={`${styles.bubble} ${styles.bubbleMe}`} lang={open.lang}>{t.q}</div>
                            </div>
                            <div className={styles.msgRow}>
                                <Tiger pose="happy" size={34} label="" className={styles.msgAvatar} />
                                <div className={`${styles.bubble} ${styles.bubbleHo} ${styles.answer}`}>
                                    <MarkdownRenderer content={t.a} />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
