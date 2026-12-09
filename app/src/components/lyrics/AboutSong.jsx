import { Faq } from '@/components/adlanding/LandingParts';
import styles from '@/styles/components/studynotes.module.scss';

// "What the song is about" plus a few questions, written once per song
// (server/services/lyricAutoPublish.js) from its line translations.
export default function AboutSong({ lyric }) {
    const about = lyric?.about;
    if (!about?.meaning) return null;
    const paragraphs = about.meaning.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
    return (
        <section className={styles.about} aria-labelledby="about-song">
            <p className={styles.label}>About the song</p>
            <h2 id="about-song" className={styles.title}>What &ldquo;{lyric.title}&rdquo; is about</h2>
            {paragraphs.map((p) => <p key={p} className={styles.aboutText}>{p}</p>)}
            {about.faq?.length > 0 && <Faq items={about.faq} title={`${lyric.title} lyrics: questions`} inColumn />}
        </section>
    );
}
