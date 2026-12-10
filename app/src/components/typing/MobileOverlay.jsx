import Link from 'next/link';
import styles from '@/styles/components/typing/mobileoverlay.module.scss';
import Mascot from '@/components/Mascot';

// Sits under the page H1. Phones cannot run the keyboard drills, and this
// notice says so without becoming the page's only heading.
export default function MobileOverlay() {
    return (
        <section className={styles.overlay} aria-labelledby="typing-desktop-notice">
            <div className={styles.content}>
                <div className={styles.icon}>
                    <Mascot pose="point" size={96} motion="bob" />
                </div>
                <h2 id="typing-desktop-notice" className={styles.title}>Desktop Only</h2>
                <p className={styles.message}>
                    Korean typing practice needs a physical keyboard, so the drills run on a desktop or laptop.
                    You can read what the practice covers here. Open this page on a computer for the keyboard, the drills, and your speed.
                </p>
                <div className={styles.features}>
                    <h3>What you&apos;ll get on desktop:</h3>
                    <ul>
                        <li>Interactive Korean keyboard display</li>
                        <li>Multiple practice modes (row drilling, random characters, paragraphs)</li>
                        <li>Real-time typing speed and accuracy tracking</li>
                        <li>Progressive difficulty levels</li>
                    </ul>
                </div>
                <Link href="/hangeul" className={styles.altButton}>
                    Practice letters instead
                </Link>
            </div>
        </section>
    );
}
