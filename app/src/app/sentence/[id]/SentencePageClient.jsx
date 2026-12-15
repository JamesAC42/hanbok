'use client';
import { SentenceAnalyzerInline } from '@/components/SentenceAnalyzer';
import Dashboard from '@/components/Dashboard';

import styles from '@/styles/pages/analysispage.module.scss';

// Drawn right away, also while the session is still loading: the breakdown
// itself is the same for everyone, and the parts that depend on who is
// looking (flashcard status, sign-up box, Plus previews) wait for the session.
const SentencePageClient = ({ id, initialSentence }) => (
    <Dashboard noScroll={true}>
        <div className={styles.analysisContainer}>
            <SentenceAnalyzerInline sentenceId={id} initialSentence={initialSentence} />
        </div>
    </Dashboard>
);

export default SentencePageClient;
