'use client';
import { useEffect, useState } from 'react';

// Dec 24 test (seo/tests/listen-first-2026-12.md in project files): on Korean
// phrase pages, version b shows "Hear it in a sentence" + Break it down up
// front instead of only after Listen. 50/50 per visitor, kept in
// localStorage; ?listen=a|b forces one. sign-up events carry `lv` (analytics.js).
export const LISTEN_TEST_KEY = 'hanbokListenTest';
const SIDES = ['a', 'b'];

export const useListenTest = (on) => {
    const [side, setSide] = useState(null);
    useEffect(() => {
        if (!on) return;
        try {
            const want = new URLSearchParams(window.location.search).get('listen');
            if (SIDES.includes(want)) { localStorage.setItem(LISTEN_TEST_KEY, want); setSide(want); return; }
            let kept = localStorage.getItem(LISTEN_TEST_KEY);
            if (!SIDES.includes(kept)) {
                kept = SIDES[Math.floor(Math.random() * SIDES.length)];
                localStorage.setItem(LISTEN_TEST_KEY, kept);
            }
            setSide(kept);
        } catch { setSide('a'); }
    }, [on]);
    return side;
};
