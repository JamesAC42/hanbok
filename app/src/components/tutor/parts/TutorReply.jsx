'use client';
import { useMemo } from 'react';
import MarkdownRenderer from '@/components/MarkdownRenderer';
import { splitReply } from '@/lib/tutorParts';
import { useParts } from './PartsContext';
import SentencePart from './SentencePart';
import TonePart from './TonePart';
import ComparePart from './ComparePart';
import CheckPart from './CheckPart';
import BuildPart from './BuildPart';
import WritePart from './WritePart';
import FixPart from './FixPart';
import WordsPart from './WordsPart';
import styles from '@/styles/components/tutorParts.module.scss';

const DRAW = {
    sentence: SentencePart, tone: TonePart, compare: ComparePart, check: CheckPart,
    build: BuildPart, write: WritePart, fix: FixPart, words: WordsPart,
};

// One of Horang's replies: his words, with any interactive parts drawn where
// he put them. `latest` is false for older replies, which drop the follow-up
// questions.
export default function TutorReply({ content, streaming = false, latest = true }) {
    const { send, canSend } = useParts();
    const pieces = useMemo(() => splitReply(content, { streaming }), [content, streaming]);
    return (
        <div className={styles.reply}>
            {pieces.map((p, i) => {
                if (p.type === 'text') return <MarkdownRenderer key={i} content={p.text} />;
                if (p.type === 'waiting') return p.kind === 'next' ? null : <div key={i} className={`${styles.part} ${styles.waiting}`} aria-hidden="true"><i /><i /><i /></div>;
                if (p.part.kind === 'next') {
                    if (!latest || streaming || !send) return null;
                    return (
                        <div key={i} className={styles.next}>
                            {p.part.asks.map((a) => <button key={a} type="button" disabled={!canSend} onClick={() => send(a, 'next')}>{a}</button>)}
                        </div>
                    );
                }
                const Part = DRAW[p.part.kind];
                return <Part key={i} part={p.part} />;
            })}
        </div>
    );
}
