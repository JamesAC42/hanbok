'use client';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { track } from '@/lib/analytics';
import SoundLayer from '@/components/analysis/layers/SoundLayer';
import PracticeLayer from '@/components/analysis/layers/PracticeLayer';
import MapLayer from '@/components/analysis/layers/MapLayer';
import AskLayer from '@/components/analysis/layers/AskLayer';
import { buildMap } from '@/lib/sentenceMap';
import styles from '@/styles/components/sentenceanalyzer/layers.module.scss';

const PLAN_NAMES = ['free', 'basic', 'plus'];

// The row of extra layers under a breakdown. Each layer opens in place; free
// learners see a real part of it and a lock. Every open is tracked so we can
// see which layers people actually want.
// Free and signed-out learners get one Plus layer already open (the sentence
// map, else how it's said), so they see what Plus adds without hunting for a
// tab: in Nov-Dec 2026 tabs were opened on ~2% of breakdowns. `autoPreview`
// is off on lyric pages.
const AnalysisLayers = ({ analysis: given, language, sentenceKey, sentenceId, autoPreview = false }) => {
    const { user, loading } = useAuth();
    // Analyses made before sentence maps existed (all Japanese ones before
    // Dec 2026, older Korean ones) get their map made once on request.
    const [chunks, setChunks] = useState(null);
    const [chunksDone, setChunksDone] = useState(false);
    const savedId = /^\d+$/.test(String(sentenceId ?? '')) ? sentenceId : null;
    const missingMap = !buildMap(given);
    useEffect(() => {
        setChunks(null);
        setChunksDone(false);
        if (!missingMap || !savedId) return;
        let gone = false;
        fetch(`/api/analysis/chunks?sentence=${encodeURIComponent(sentenceKey || savedId)}`, { credentials: 'include' })
            .then(r => (r.ok ? r.json() : null))
            .then(d => { if (!gone && Array.isArray(d?.chunks) && d.chunks.length) setChunks(d.chunks); })
            .catch(() => {})
            .finally(() => { if (!gone) setChunksDone(true); });
        return () => { gone = true; };
    }, [missingMap, savedId, sentenceKey]);
    const analysis = useMemo(() => (chunks ? { ...given, chunks } : given), [given, chunks]);
    const tier = user?.tier || 0;
    const hasPlus = tier >= 2;
    // undefined = nobody has touched the tabs yet.
    const [picked, setPicked] = useState(undefined);

    const layers = [
        language === 'ko' && { id: 'sound', label: "How it's said", plus: true },
        buildMap(analysis) && { id: 'map', label: 'Sentence map', plus: true },
        { id: 'practice', label: 'Practice it', plus: true },
        /^\d+$/.test(String(sentenceId ?? '')) && { id: 'ask', label: 'Ask Horangi' },
    ].filter(Boolean);

    // Wait for a map being made, so the preview doesn't jump from one layer to another.
    const mapPending = missingMap && savedId && !chunksDone;
    const autoId = autoPreview && !loading && !hasPlus && !mapPending
        ? (layers.find(l => l.id === 'map') || layers.find(l => l.id === 'sound'))?.id || null
        : null;
    const open = picked === undefined ? autoId : picked;
    const auto = picked === undefined && open !== null;

    const toggle = (id) => {
        const next = open === id ? null : id;
        setPicked(next);
        if (next) track('layer_open', { layer: id, plan: PLAN_NAMES[tier] || 'free', language });
    };

    return (
        <section className={styles.layers} aria-label="Go deeper">
            <div className={styles.layerRow} role="tablist">
                <span className={styles.rowLabel}>Go deeper</span>
                {layers.map(l => (
                    <button
                        key={l.id}
                        type="button"
                        role="tab"
                        aria-selected={open === l.id}
                        className={`${styles.layerTab} ${open === l.id ? styles.layerTabOpen : ''}`}
                        onClick={() => toggle(l.id)}
                    >
                        {l.label}
                        {l.plus && !hasPlus && <span className={styles.plusBadge}>Plus</span>}
                    </button>
                ))}
            </div>
            {open === 'sound' && <SoundLayer analysis={analysis} hasPlus={hasPlus} sentenceId={sentenceId} auto={auto} />}
            {open === 'map' && <MapLayer analysis={analysis} language={language} hasPlus={hasPlus} auto={auto} />}
            {open === 'ask' && <AskLayer analysis={analysis} language={language} sentenceId={sentenceId} />}
            {open === 'practice' && (
                <PracticeLayer analysis={analysis} language={language} sentenceKey={sentenceKey} tier={tier} />
            )}
        </section>
    );
};

export default AnalysisLayers;
