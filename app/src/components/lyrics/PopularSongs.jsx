import Link from 'next/link';
import styles from '@/styles/pages/adlanding.module.scss';

// The lyric pages Google shows most (Search Console impressions, Dec 2026).
// Most of them sit at position 8-9 for "<song> lyrics", where a few places
// up is worth a lot of clicks, so the word pages link to them.
export const POPULAR_SONGS = {
    ko: [
        ['woodz-drowning', 'Drowning', 'WOODZ'],
        ['enhypen-moonstruck', 'Moonstruck', 'ENHYPEN'],
        ['stray-kids-gods-menu', "God's Menu", 'Stray Kids'],
        ['enhypen-still-monster', 'Still Monster', 'ENHYPEN'],
        ['kim-sung-jae-as-i-told-you', 'As I Told You', 'Kim Sung-jae'],
        ['enhypen-no-doubt', 'No Doubt', 'ENHYPEN'],
        ['enhypen-brought-the-heat-back', 'Brought The Heat Back', 'ENHYPEN'],
        ['enhypen-polaroid-love', 'Polaroid Love', 'ENHYPEN'],
        ['stray-kids-collision', 'Collision', 'Stray Kids'],
        ['stray-kids-megaverse', 'MEGAVERSE', 'Stray Kids'],
        ['day6-love-me-or-leave-me', 'Love Me or Leave Me', 'DAY6'],
        ['ikon-love-scenario', 'Love Scenario', 'iKON'],
        ['stray-kids-chk-chk-boom', 'CHK CHK BOOM', 'Stray Kids'],
        ['loona-hi-high', 'Hi High', 'LOONA'],
        ['yena-nemonemo', 'NEMONEMO', 'YENA'],
        ['ateez-bouncy', 'BOUNCY', 'ATEEZ'],
    ],
    ja: [
        ['mass-of-the-fermenting-dregs-aoi-koi-daidaiiro-no-hi', 'Aoi, Koi, Daidaiiro no Hi', 'Mass of the Fermenting Dregs'],
        ['ado-sakura-biyori-and-time-machine-with-hatsune-miku', 'Sakura Biyori and Time Machine', 'Ado'],
        ['mass-of-the-fermenting-dregs-dramatic', 'Dramatic', 'Mass of the Fermenting Dregs'],
        ['mass-of-the-fermenting-dregs-delusionalism', 'Delusionalism', 'Mass of the Fermenting Dregs'],
        ['kataomoi-aimer', 'Kataomoi', 'Aimer'],
        ['creepy-nuts-otonoke', 'Otonoke', 'Creepy Nuts'],
        ['ado-backlight', 'Backlight', 'Ado'],
        ['yorushika-rain-with-cappuccino', 'Rain with Cappuccino', 'Yorushika'],
        ['takahashi-youko-cruel-angels-thesis', "A Cruel Angel's Thesis", 'Yoko Takahashi'],
        ['asaka-shiny-days', 'Shiny Days', 'Asaka'],
    ],
};

const LANGUAGE = { ko: 'Korean', ja: 'Japanese' };

export default function PopularSongs({ lang = 'ko' }) {
    const songs = POPULAR_SONGS[lang];
    if (!songs?.length) return null;
    const title = `Popular ${LANGUAGE[lang]} song lyrics in English`;
    return (
        <nav className={styles.popularWords} aria-label={title}>
            <h2 className={styles.popularTitle}>{title}</h2>
            <ul>
                {songs.map(([slug, song, artist]) => (
                    <li key={slug}>
                        <Link href={`/lyrics/${slug}`}>
                            <b>{song}</b> <span>{artist} lyrics</span>
                        </Link>
                    </li>
                ))}
            </ul>
        </nav>
    );
}
