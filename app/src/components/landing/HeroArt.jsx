'use client';
import { useEffect, useState } from 'react';
import { preload } from 'react-dom';
import styles from '@/styles/pages/landing.module.scss';

// The watercolor behind the hero. ?art=<name> swaps in another painting so
// the candidates can be compared on staging; the default is set in the CSS.
const ART = {
    peaks: 'hero-peaks',
    peaks2: 'hero-peaks-2',
    pine: 'hero-pine',
    pine2: 'hero-pine-2',
    village: 'hero-village',
    village2: 'hero-village-2',
    old: 'hero-watercolor',
};

const HeroArt = () => {
    const [art, setArt] = useState(null);
    // The painting is a CSS background and the largest paint on the home page,
    // so start it from the page head instead of after the stylesheet.
    preload('/images/landing/hero-pine.webp', { as: 'image', fetchPriority: 'high' });

    useEffect(() => {
        const name = new URLSearchParams(window.location.search).get('art');
        if (ART[name]) setArt(ART[name]);
    }, []);

    return (
        <div
            className={styles.heroArt}
            aria-hidden="true"
            style={art ? { backgroundImage: `url('/images/landing/${art}.webp')` } : undefined}
        />
    );
};

export default HeroArt;
