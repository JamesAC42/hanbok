'use client';
import { useLayoutEffect, useSyncExternalStore } from 'react';

// Which top-of-page pieces are on screen right now, so the promo strips can
// get out of their way: the public site header (components/HeaderNav) and
// the sale strip a page drew on the server (components/SaleStrip).
const counts = { header: 0, saleStrip: 0 };
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());
const subscribe = (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
};

// Call from the component while it is mounted.
export const useMarkOnPage = (key) => {
    useLayoutEffect(() => {
        counts[key] += 1;
        emit();
        return () => {
            counts[key] -= 1;
            emit();
        };
    }, [key]);
};

// False on the server and during hydration, then true once the piece mounts.
export const useIsOnPage = (key) => useSyncExternalStore(subscribe, () => counts[key] > 0, () => false);
