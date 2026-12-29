'use client';
import { useEffect, useRef } from 'react';

const SHEET = '(max-width: 1200px)'; // where the word panel is a bottom sheet (analysis.module.scss)
const CLOSE_AT = 80;     // px pulled down that closes it
const FLICK = 0.25;      // px per ms over the whole swipe: a quick flick closes it sooner

// Is anything between the touch and the sheet scrolled down? Then a downward
// swipe scrolls that back up instead of pulling the sheet.
const scrolledInside = (target, sheet) => {
    for (let el = target; el && el !== sheet; el = el.parentElement) {
        if (el.scrollTop > 0) return true;
    }
    return false;
};

// Swipe down to close a bottom sheet, from anywhere on it. The browser would
// otherwise take the swipe as pull-to-refresh and reload the page.
// Returns the ref for the sheet, which follows the finger through --drag.
export default function useSheetSwipe(open, onClose) {
    const ref = useRef(null);
    const close = useRef(onClose);
    useEffect(() => { close.current = onClose; });

    useEffect(() => {
        const sheet = ref.current;
        if (!open || !sheet) return undefined;
        const root = document.documentElement;
        let touch = null; // { x, y, at, down, pulling }

        const settle = () => {
            touch = null;
            delete sheet.dataset.dragging;
        };
        const onStart = (e) => {
            touch = null;
            // A slider inside the sheet keeps its own touches.
            if (e.target.closest?.('[data-no-swipe]')) return;
            if (e.touches.length !== 1 || !window.matchMedia(SHEET).matches || scrolledInside(e.target, sheet)) return;
            const { clientX: x, clientY: y } = e.touches[0];
            touch = { x, y, at: e.timeStamp, down: 0, pulling: false };
        };
        const onMove = (e) => {
            if (!touch) return;
            const { clientX: x, clientY: y } = e.touches[0];
            const down = y - touch.y;
            if (!touch.pulling) {
                // The first move decides: only a mostly downward one pulls the sheet.
                if (down <= 0 || Math.abs(x - touch.x) > down) { touch = null; return; }
                touch.pulling = true;
                sheet.dataset.dragging = '1';
            }
            if (e.cancelable) e.preventDefault();
            touch.down = Math.max(0, down);
            sheet.style.setProperty('--drag', `${touch.down}px`);
        };
        const onEnd = (e) => {
            if (!touch?.pulling) { touch = null; return; }
            const { down, at } = touch;
            const flicked = down > 30 && down / Math.max(1, e.timeStamp - at) > FLICK;
            settle();
            if (down > CLOSE_AT || flicked) close.current?.();
            else sheet.style.removeProperty('--drag');
        };
        const onCancel = () => { settle(); sheet.style.removeProperty('--drag'); };

        // No pull-to-refresh behind the open sheet either.
        const before = root.style.overscrollBehaviorY;
        if (window.matchMedia(SHEET).matches) root.style.overscrollBehaviorY = 'contain';

        sheet.addEventListener('touchstart', onStart, { passive: true });
        sheet.addEventListener('touchmove', onMove, { passive: false });
        sheet.addEventListener('touchend', onEnd);
        sheet.addEventListener('touchcancel', onCancel);
        return () => {
            sheet.removeEventListener('touchstart', onStart);
            sheet.removeEventListener('touchmove', onMove);
            sheet.removeEventListener('touchend', onEnd);
            sheet.removeEventListener('touchcancel', onCancel);
            root.style.overscrollBehaviorY = before;
            settle();
            sheet.style.removeProperty('--drag');
        };
    }, [open]);

    return ref;
}
