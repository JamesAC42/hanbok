'use client';
import { useEffect, useMemo } from 'react';
import { reviewWriting, usableNatural, markParts, changedWords } from '@/lib/mistakeMarks';
import { track } from '@/lib/analytics';
import getFontClass from '@/lib/fontClass';
import styles from '@/styles/components/sentenceanalyzer/mistakes.module.scss';

// When the input is the learner's own writing and has mistakes, show them
// first: the sentence with the wrong parts marked, the fixed sentence, and
// one line on each. A correct sentence that still sounds translated gets a
// softer card with a natural version, marked as a suggestion, and so does a
// casual line that could show an elder more respect (아버지 회사 갔어). Breakdowns
// made before Dec 2026 have none of these.
const Marked = ({ text, parts, kind, font }) => (
    <span className={font}>
        {markParts(text, parts).map((p, i) => (p.mark
            ? <mark key={i} className={styles[kind]}>{p.text}</mark>
            : <span key={i}>{p.text}</span>))}
    </span>
);

const Changed = ({ from, to, font }) => (
    <span className={font}>
        {changedWords(from, to).map((p, i) => (p.mark
            ? <mark key={i} className={styles.fix}>{p.text}</mark>
            : <span key={i}>{p.text}</span>))}
    </span>
);

const Suggestion = () => <span className={styles.tag}>Suggestion</span>;

const MistakesCard = ({ sentence, language }) => {
    const { mistakes, corrected, respectful } = useMemo(() => reviewWriting(sentence, language), [sentence, language]);
    const font = getFontClass(language);
    // Korean breaks at spaces; Japanese has none, so it keeps normal breaking.
    const line = language === 'ko' ? `${styles.line} ${styles.words}` : styles.line;
    const original = sentence?.original || '';
    const natural = useMemo(() => usableNatural(sentence), [sentence]);

    useEffect(() => {
        if (mistakes.length) track('mistakes_view', { count: mistakes.length, language });
        if (natural) track('natural_view', { language, withMistakes: mistakes.length ? 1 : 0 });
        if (respectful) track('respectful_view', { language, withMistakes: mistakes.length ? 1 : 0 });
    // One view per sentence.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [original, mistakes.length, !!natural, !!respectful]);

    if (!mistakes.length && !natural && !respectful) return null;

    if (!mistakes.length && !natural) {
        return (
            <section className={`${styles.card} ${styles.soft}`} aria-label="A more respectful way to say it">
                <h3 className={styles.title}>A more respectful way to say it <Suggestion /></h3>
                <div className={styles.compare}>
                    <div className={styles.row}>
                        <span className={styles.label}>You wrote</span>
                        <p className={`${line} ${font}`}>{original}</p>
                    </div>
                    <div className={styles.row}>
                        <span className={styles.label}>Respectful</span>
                        <p className={line}><Changed from={original} to={respectful.text} font={font} /></p>
                    </div>
                </div>
                {respectful.why.map((why, i) => <p key={i} className={styles.why}>{why}</p>)}
                <p className={styles.note}>What you wrote is fine in casual speech. Say it this way to show respect.</p>
            </section>
        );
    }

    if (!mistakes.length) {
        return (
            <section className={`${styles.card} ${styles.soft}`} aria-label="A more natural way to say it">
                <h3 className={styles.title}>A more natural way to say it <Suggestion /></h3>
                <div className={styles.compare}>
                    <div className={styles.row}>
                        <span className={styles.label}>You wrote</span>
                        <p className={`${line} ${font}`}>{original}</p>
                    </div>
                    <div className={styles.row}>
                        <span className={styles.label}>Natural</span>
                        <p className={line}><Changed from={original} to={natural.text} font={font} /></p>
                    </div>
                </div>
                {natural.why && <p className={styles.why}>{natural.why}</p>}
                <p className={styles.note}>Nothing here is wrong. This is just how people usually say it.</p>
            </section>
        );
    }

    const n = mistakes.length;

    return (
        <section className={styles.card} aria-label="Mistakes to fix">
            <h3 className={styles.title}>{n === 1 ? 'One thing to fix' : `${n} things to fix`}</h3>
            <div className={styles.compare}>
                <div className={styles.row}>
                    <span className={styles.label}>You wrote</span>
                    <p className={line}>
                        <Marked text={original} parts={mistakes.map(m => m.wrong)} kind="wrong" font={font} />
                    </p>
                </div>
                {corrected && corrected !== original && (
                    <div className={styles.row}>
                        <span className={styles.label}>Better</span>
                        <p className={line}>
                            <Marked text={corrected} parts={mistakes.map(m => m.fix)} kind="fix" font={font} />
                        </p>
                    </div>
                )}
            </div>
            <ul className={styles.list}>
                {mistakes.map((m, i) => (
                    <li key={i}>
                        <span className={`${styles.change} ${font}`}>
                            <s className={styles.wrong}>{m.wrong}</s>
                            <span className={styles.arrow} aria-hidden="true">→</span>
                            <b className={styles.fix}>{m.fix}</b>
                        </span>
                        {m.why && <span className={styles.why}>{m.why}</span>}
                    </li>
                ))}
            </ul>
            {natural && (
                <div className={styles.natural}>
                    <span className={styles.naturalHead}>More natural <Suggestion /></span>
                    <p className={line}><Changed from={corrected || original} to={natural.text} font={font} /></p>
                    {natural.why && <span className={styles.why}>{natural.why}</span>}
                </div>
            )}
            {respectful && !natural && (
                <div className={styles.natural}>
                    <span className={styles.naturalHead}>More respectful <Suggestion /></span>
                    <p className={line}><Changed from={corrected || original} to={respectful.text} font={font} /></p>
                </div>
            )}
            <p className={styles.note}>The breakdown below follows what you wrote.</p>
        </section>
    );
};

export default MistakesCard;
