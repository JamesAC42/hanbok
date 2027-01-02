import Link from 'next/link';
import { TOPIK_LEVELS, itemsAtLevel, topikItems, topikLevelHref, hasLevelPage } from '@/content/topik';
import styles from './GrammarLevels.module.scss';

// "Grammar by level" on the Learn hub: every Korean grammar point we explain
// (guides + pattern pages), grouped by TOPIK level, so learners past the
// beginner guides can see what comes next.
const shortForm = (form) => String(form).split(/[,/]/)[0].trim();

export default function GrammarLevels() {
    const total = topikItems.length;
    const pastBasics = topikItems.filter((i) => i.level >= 3).length;
    return (
        <section className={styles.wrap} aria-labelledby="grammar-by-level">
            <p className={styles.kicker}>Past the basics?</p>
            <h2 className={styles.title} id="grammar-by-level">Korean grammar by level</h2>
            <p className={styles.dek}>
                {total} grammar points sorted by TOPIK level, each with examples you can tap. {pastBasics} of them are
                intermediate and advanced (levels 3 to 6). Taking the test? See <Link href="/topik">TOPIK practice</Link>.
            </p>
            <ul className={styles.grid}>
                {TOPIK_LEVELS.map(({ level, exam, dek }) => {
                    const items = itemsAtLevel(level);
                    const href = hasLevelPage(level) ? topikLevelHref(level) : `/topik-grammar#level-${level}`;
                    const sample = [...new Set(items.filter((i) => !i.guide).map((i) => shortForm(i.form)))].slice(0, 4);
                    return (
                        <li key={level}>
                            <Link href={href} className={`${styles.card} ${level >= 3 ? styles.mid : ''}`}>
                                <span className={styles.head}>
                                    <span className={styles.level}>Level {level}</span>
                                    <span className={styles.count}>{exam} · {items.length} points</span>
                                </span>
                                <span className={styles.levelDek}>{dek}</span>
                                {sample.length > 0 && (
                                    <span className={styles.forms} lang="ko">
                                        {sample.map((f) => <span key={f} className={styles.form}>{f}</span>)}
                                    </span>
                                )}
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
