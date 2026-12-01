'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import Dashboard from '@/components/Dashboard';
import ComposeSummary from '@/components/compose/ComposeSummary';
import styles from '@/styles/pages/compose.module.scss';

// One past Write it set, sentence by sentence, to study what went wrong.
export default function ComposeSetReview() {
    const { setId } = useParams();
    const [set, setSet] = useState(undefined);

    useEffect(() => {
        fetch(`/api/compose/sets/${encodeURIComponent(setId)}`, { credentials: 'include' })
            .then((r) => r.json()).then((d) => setSet(d.success ? d.set : null)).catch(() => setSet(null));
    }, [setId]);

    const when = set ? new Date(set.startedAt).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) : '';
    return (
        <Dashboard>
            <div className={styles.page}>
                <Link href="/compose" className={styles.backLink}>← Write it</Link>
                {set === undefined && <p className={styles.weekLine}>Loading…</p>}
                {set === null && <p className={styles.error}>That set could not be found. It may belong to another account.</p>}
                {set && (
                    <ComposeSummary
                        items={set.items}
                        language={set.language}
                        title={`${when} · ${set.done} of ${set.size} done`}
                        onSetup={() => { window.location.href = '/compose'; }}
                    />
                )}
            </div>
        </Dashboard>
    );
}
