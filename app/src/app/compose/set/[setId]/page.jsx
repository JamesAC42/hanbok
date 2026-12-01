'use client';
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import Dashboard from '@/components/Dashboard';
import ComposeSummary from '@/components/compose/ComposeSummary';
import { composeEvent } from '@/lib/composeEvents';
import styles from '@/styles/pages/compose.module.scss';

// One past Compose set, sentence by sentence, to study what went wrong.
export default function ComposeSetReview() {
    const { setId } = useParams();
    const [set, setSet] = useState(undefined);

    const logged = useRef(null);
    useEffect(() => {
        if (logged.current !== setId) composeEvent('review_view', {}, setId);
        logged.current = setId;
        fetch(`/api/compose/sets/${encodeURIComponent(setId)}`, { credentials: 'include' })
            .then((r) => r.json()).then((d) => setSet(d.success ? d.set : null)).catch(() => setSet(null));
    }, [setId]);

    const when = set ? new Date(set.startedAt).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) : '';
    return (
        <Dashboard>
            <div className={styles.page}>
                <Link href="/compose" className={styles.backLink}>← Compose</Link>
                {set === undefined && <p className={styles.weekLine}>Loading…</p>}
                {set === null && <p className={styles.error}>That set could not be found. It may belong to another account.</p>}
                {set && (
                    <ComposeSummary
                        items={set.items}
                        language={set.language}
                        setId={set.setId}
                        title={`${when} · ${set.done} of ${set.size} done`}
                        onSetup={() => { window.location.href = '/compose'; }}
                    />
                )}
            </div>
        </Dashboard>
    );
}
