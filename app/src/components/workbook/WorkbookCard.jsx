'use client';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { track } from '@/lib/analytics';
import styles from './WorkbookCard.module.scss';
import { usePlayStoreApp } from '@/lib/pwa';

// Sale card for the printable K-Drama Korean bundle (four PDFs on Gumroad).
// Shown on Korean word pages to signed-out visitors only, and only when the
// server sets WORKBOOK_URL (/api/workbook-config). The countdown runs to the
// real end of the launch price (WORKBOOK_SALE_END) and never restarts; after
// it the card shows the full price with no clock.
const LAUNCH = 9;
const FULL = 19;
const SEPARATELY = 42;
const ITEMS = [
    ['K-Drama Korean workbook (77 pages)', 19],
    ['Hangul writing practice pack', 9],
    ['90 printable flashcards', 9],
    ["Who's who wall chart", 5],
];

let configPromise;
const loadConfig = () => {
    if (!configPromise) {
        configPromise = fetch('/api/workbook-config')
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null);
    }
    return configPromise;
};

const left = (end, now) => {
    const ms = Math.max(0, end - now);
    const m = Math.floor(ms / 60000);
    return { d: Math.floor(m / 1440), h: Math.floor(m / 60) % 24, m: m % 60, s: Math.floor(ms / 1000) % 60 };
};

// Umami event data can't split by device, so the card says which it is.
const device = () => (typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px)').matches ? 'phone' : 'desktop');

const withUtm = (url, slug, medium = 'card', campaign = 'kdrama_wb') => {
    try {
        const u = new URL(url);
        u.searchParams.set('utm_source', 'hanbok');
        u.searchParams.set('utm_medium', medium);
        u.searchParams.set('utm_campaign', campaign);
        u.searchParams.set('utm_content', slug);
        return u.toString();
    } catch {
        return url;
    }
};

// `from` (ISO time) keeps the card hidden until then, so a page under a live
// test can get it the moment the test is read without a second deploy.
export default function WorkbookCard({ page, slug, slim = false, from, word }) {
    const spot = slim ? 'top' : 'body';
    // `word`: the page's Korean word, passed only when it is in the book.
    const inBook = word ? 1 : 0;
    const { user, loading } = useAuth();
    const [config, setConfig] = useState(null);
    const [now, setNow] = useState(null);
    const ref = useRef(null);
    const seen = useRef(false);

    useEffect(() => {
        let alive = true;
        loadConfig().then((c) => { if (alive) setConfig(c); });
        return () => { alive = false; };
    }, []);

    const end = config?.saleEnd ? Date.parse(config.saleEnd) : 0;
    const onSale = now != null && end > now;

    useEffect(() => {
        setNow(Date.now());
        if (!end) return undefined;
        const id = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(id);
    }, [end]);

    // Never inside the Google Play app: nothing is sold there (Play billing rules).
    const playApp = usePlayStoreApp();
    const show = !loading && !user && !playApp && config?.url && now != null && (!from || now >= Date.parse(from));

    useEffect(() => {
        const el = ref.current;
        if (!show || !el || !('IntersectionObserver' in window)) return undefined;
        const io = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting && !seen.current) {
                seen.current = true;
                track('workbook_card_view', { page, slug, sale: onSale ? 1 : 0, device: device(), spot, inBook });
                io.disconnect();
            }
        }, { threshold: 0.5 });
        io.observe(el);
        return () => io.disconnect();
    }, [show, page, slug, onSale, spot, inBook]);

    if (!show) return null;

    const price = onSale ? LAUNCH : FULL;
    const t = onSale ? left(end, now) : null;
    const href = withUtm(config.url, slug);
    const off = Math.round((1 - LAUNCH / SEPARATELY) * 100);
    const click = () => track('workbook_card_click', { page, slug, sale: onSale ? 1 : 0, device: device(), spot, inBook });
    // Free sample (WORKBOOK_SAMPLE_URL): a no-cost first step for visitors
    // not ready to pay. Its last page links to the set.
    const sampleHref = config.sampleUrl ? withUtm(config.sampleUrl, slug, 'site', 'wb_sample') : null;
    const sampleClick = () => track('workbook_sample_click', { page, slug, device: device(), spot, inBook });

    // Slim strip near the top of a page: one line, so the try box and
    // sign-up card below it barely move.
    if (slim) {
        return (
            <aside ref={ref} className={styles.slim} aria-label="Printable workbook">
                <img src="/images/workbook/page-1.webp" alt="" width="360" height="466" loading="lazy" aria-hidden="true" />
                <div className={styles.slimText}>
                    <p className={styles.slimLabel}>
                        {onSale ? <>New Year sale · ends in {t.d > 0 && `${t.d}d `}{t.h}h {t.d === 0 && `${t.m}m`}</> : 'Printable workbook'}
                    </p>
                    <p className={styles.slimTitle}>
                        {word
                            ? <><b lang="ko">{word}</b> is in the K-drama workbook. Trace it, hear it, test yourself: 4 PDFs for ${price}</>
                            : <>Print the 90 K-drama words: 4 PDFs for ${price}</>}
                        {onSale && <> <s>${SEPARATELY}</s></>}
                    </p>
                </div>
                <div className={styles.slimActions}>
                    <a className={styles.slimButton} href={href} target="_blank" rel="noopener" onClick={click}>
                        {onSale ? `Get ${off}% off` : 'See the set'}
                    </a>
                    {sampleHref && (
                        <a className={styles.slimSample} href={sampleHref} target="_blank" rel="noopener" onClick={sampleClick}>
                            Free 18-page sample
                        </a>
                    )}
                </div>
            </aside>
        );
    }

    return (
        <aside ref={ref} className={styles.card} aria-label="Printable workbook">
            <div className={styles.top}>
                <span>{onSale ? 'New Year launch sale' : 'Printable workbook'}</span>
                {onSale && (
                    <span className={styles.clock} role="timer" aria-label={`Sale ends in ${t.d} days ${t.h} hours ${t.m} minutes`}>
                        Ends in
                        {t.d > 0 && <span>{t.d}d</span>}
                        <span>{t.h}h</span>
                        <span>{t.m}m</span>
                        {t.d === 0 && <span>{t.s}s</span>}
                    </span>
                )}
            </div>
            <div className={styles.body}>
                <div className={styles.stack} aria-hidden="true">
                    <img src="/images/workbook/page-1.webp" alt="" width="360" height="466" loading="lazy" />
                    <img src="/images/workbook/page-16.webp" alt="" width="360" height="466" loading="lazy" />
                    <img src="/images/workbook/page-7.webp" alt="" width="360" height="466" loading="lazy" />
                </div>
                <div>
                    <p className={styles.title}>
                        Print the 90 K-drama words.{onSale && <> <em>{off}% off.</em></>}
                    </p>
                    <ul className={styles.items}>
                        {ITEMS.map(([name, usd]) => (
                            <li key={name}><span>{name}</span><s>${usd}</s></li>
                        ))}
                    </ul>
                    <div className={styles.price}>
                        <span className={styles.now}>${price}</span>
                        {onSale ? (
                            <>
                                <span className={styles.was}>${SEPARATELY}</span>
                                <span className={styles.save}>Save ${SEPARATELY - LAUNCH}</span>
                            </>
                        ) : (
                            <span className={styles.separately}>Bought separately: <s>${SEPARATELY}</s></span>
                        )}
                    </div>
                    <a
                        className={styles.button}
                        href={href}
                        target="_blank"
                        rel="noopener"
                        onClick={click}
                    >
                        Get all four for ${price}
                    </a>
                    <p className={styles.fine}>
                        {onSale
                            ? `$${SEPARATELY} is the price of the four PDFs bought one by one. The launch price ends Jan 5 at midnight ET, then the set is $${FULL}. Instant download.`
                            : `$${SEPARATELY} is the price of the four PDFs bought one by one. Instant download.`}
                    </p>
                </div>
            </div>
        </aside>
    );
}
