'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import PlusGate from '@/components/analysis/layers/PlusGate';
import { useAuth } from '@/contexts/AuthContext';
import { track } from '@/lib/analytics';
import SoundLayer from '@/components/analysis/layers/SoundLayer';
import PracticeLayer from '@/components/analysis/layers/PracticeLayer';
import MapLayer from '@/components/analysis/layers/MapLayer';
import AskLayer from '@/components/analysis/layers/AskLayer';
import RegistersLayer from '@/components/analysis/layers/RegistersLayer';
import { buildMap } from '@/lib/sentenceMap';
import { claimFreeLook, isFreeLookHeld } from '@/lib/freeLook';
import styles from '@/styles/components/sentenceanalyzer/layers.module.scss';

const PLAN_NAMES = ['free', 'basic', 'plus'];

// Dec 2026 test: half of free visitors get "Other ways to say it" open under
// the breakdown instead of the sentence map (Korean and Japanese). Kept per
// browser so the same person always sees the same one.
const BUCKET_KEY = 'hanbok_preview_bucket';
const usePreviewBucket = () => {
    const [bucket, setBucket] = useState(null);
    useEffect(() => {
        let b = null;
        try { b = localStorage.getItem(BUCKET_KEY); } catch {}
        if (b !== 'map' && b !== 'registers') {
            b = Math.random() < 0.5 ? 'map' : 'registers';
            try { localStorage.setItem(BUCKET_KEY, b); } catch {}
        }
        setBucket(b);
    }, []);
    return bucket;
};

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
        savedId && (language === 'ko' || language === 'ja') && { id: 'registers', label: 'Other ways to say it', plus: true },
        { id: 'practice', label: 'Practice it', plus: true },
        /^\d+$/.test(String(sentenceId ?? '')) && { id: 'ask', label: 'Ask Horangi' },
    ].filter(Boolean);

    // Wait for a map being made, so the preview doesn't jump from one layer to another.
    const mapPending = missingMap && savedId && !chunksDone;
    const bucket = usePreviewBucket();
    const autoOrder = bucket === 'registers' ? ['registers', 'map', 'sound'] : ['map', 'sound'];
    const autoId = autoPreview && !loading && !hasPlus && !mapPending && bucket
        ? autoOrder.map(id => layers.find(l => l.id === id)).find(Boolean)?.id || null
        : null;
    const open = picked === undefined ? autoId : picked;
    const auto = picked === undefined && open !== null;

    // Free look: once a day, a signed-in free account sees the layer that
    // opened by itself in full, then gets the trial ask under it. The locked
    // preview got 0 clicks in 100+ views (Dec 2026); this tests whether
    // seeing the whole thing first does better.
    const [freeLookKey, setFreeLookKey] = useState(null);
    // Wait for the saved id. A /sentence/ page is drawn before its id arrives,
    // and claiming under the sentence's text used up the day's look at once.
    const lookKey = savedId ? `${sentenceKey || savedId}` : '';
    const canLook = ['map', 'registers'].includes(autoId) && !!lookKey;
    const section = useRef(null);
    useEffect(() => {
        if (!user || hasPlus || !canLook) { setFreeLookKey(null); return; }
        // They signed up to see this one: bring them back to it.
        const held = isFreeLookHeld(lookKey);
        setFreeLookKey(claimFreeLook(lookKey) ? lookKey : null);
        if (held) requestAnimationFrame(() => section.current?.scrollIntoView({ block: 'center' }));
    }, [user, hasPlus, canLook, lookKey]);
    const freeLook = !!lookKey && freeLookKey === lookKey && open === autoId;
    // Signed out, the same layer opens in full once they make an account.
    const unlockKey = !loading && !user && canLook && open === autoId ? lookKey : null;
    const layerPlus = (id) => hasPlus || (freeLook && open === id);

    const toggle = (id) => {
        const next = open === id ? null : id;
        setPicked(next);
        if (next) track('layer_open', { layer: id, plan: PLAN_NAMES[tier] || 'free', language });
    };

    return (
        <section className={styles.layers} aria-label="Go deeper" ref={section}>
            <div className={styles.layerBar}>
                <span className={styles.rowLabel}>Go deeper</span>
                <div className={styles.layerRow} role="tablist">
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
            </div>
            {open === 'sound' && <SoundLayer analysis={analysis} hasPlus={hasPlus} sentenceId={sentenceId} auto={auto} />}
            {open === 'map' && <MapLayer analysis={analysis} language={language} hasPlus={layerPlus('map')} auto={auto} unlockKey={unlockKey} />}
            {open === 'registers' && (
                <RegistersLayer language={language} sentenceKey={sentenceKey || savedId} hasPlus={layerPlus('registers')} auto={auto} unlockKey={unlockKey} />
            )}
            {freeLook && (
                <PlusGate layer={open} auto={auto} variant="freeLook" title="That was today's free look at Plus">
                    Plus opens this on every sentence you break down, plus audio and no weekly limit.
                </PlusGate>
            )}
            {open === 'ask' && <AskLayer analysis={analysis} language={language} sentenceId={sentenceId} />}
            {open === 'practice' && (
                <PracticeLayer analysis={analysis} language={language} sentenceKey={sentenceKey} tier={tier} />
            )}
        </section>
    );
};

export default AnalysisLayers;
