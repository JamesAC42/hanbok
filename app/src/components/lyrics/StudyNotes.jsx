import Link from 'next/link';
import WordList from '@/components/learn/WordList';
import Tiger from '@/components/Tiger';
import SignUpCta from '@/components/learn/SignUpCta';
import DeckCard from '@/components/phrases/DeckCard';
import { buildStudyNotes } from '@/lib/lyricStudy';
import { languageName } from '@/lib/seo';
import styles from '@/styles/components/studynotes.module.scss';

// "Learn [language] with this song": the song's key words and grammar, drawn
// from its line analyses. Rendered on the server under the lyrics.
const StudyNotes = ({ lyric }) => {
    const notes = buildStudyNotes(lyric);
    if (!notes.vocab.length && !notes.grammar.length) return null;
    const language = languageName(lyric.language);
    // "Save this song's words": the key words as one flashcard deck (Dec 22).
    // Skips one-syllable Korean words (나, 너, 더): everyone knows them already.
    const deck = buildStudyNotes(lyric, { maxWords: 40 }).vocab
        .filter((v) => v.ko && v.en && (lyric.language !== 'ko' || [...v.ko].length > 1))
        .slice(0, 8)
        .map((v) => ({ w: v.ko, en: v.en }));

    return (
        <section className={styles.notes} aria-labelledby="study-notes">
            <header className={styles.head}>
                <Tiger pose="teach" size={84} />
                <div>
                    <p className={styles.label}>Study notes</p>
                    <h2 id="study-notes" className={styles.title}>Learn {language} with &ldquo;{lyric.title}&rdquo;</h2>
                    <p className={styles.dek}>
                        {notes.lineCount} lines broken down, {notes.wordCount} words and {notes.grammarCount} grammar points.
                        Here are the ones worth learning first. Tap any line in the lyrics above for its full breakdown.
                    </p>
                </div>
            </header>

            {notes.vocab.length > 0 && (
                <>
                    <h3 className={styles.sectionTitle}>Key words</h3>
                    <p className={styles.hint}>Save a word to add it to your flashcards.</p>
                    <WordList items={notes.vocab} lang={lyric.language} />
                </>
            )}

            {notes.grammar.length > 0 && (
                <>
                    <h3 className={styles.sectionTitle}>Grammar in this song</h3>
                    <ol className={styles.grammarList}>
                        {notes.grammar.map((g) => (
                            <li key={g.pattern} className={styles.grammarItem}>
                                <p className={styles.pattern} lang={lyric.language}>{g.pattern}</p>
                                <p className={styles.explanation}>{g.explanation}</p>
                                <blockquote className={styles.line}>
                                    <p lang={lyric.language}>{g.line.text}</p>
                                    {g.line.translation && <p className={styles.lineTranslation}>{g.line.translation}</p>}
                                </blockquote>
                                {g.guide && (
                                    <Link href={g.guide.href} className={styles.guideLink}>
                                        Read the guide: <span lang={lyric.language}>{g.guide.title}</span>
                                    </Link>
                                )}
                            </li>
                        ))}
                    </ol>
                </>
            )}

            <div className={styles.cta}>
                <p>Have a line from another song stuck in your head?</p>
                <Link href={lyric.language === 'ko' ? '/korean-sentence-analyzer' : '/analyze'} className={styles.ctaButton}>Break down any sentence</Link>
            </div>

            {deck.length >= 3 ? (
                <DeckCard
                    word={deck[0].w}
                    words={deck}
                    lang={lyric.language}
                    source="lyrics"
                    spot="notes"
                    title={<>Keep the {deck.length} key words from &ldquo;{lyric.title}&rdquo;</>}
                />
            ) : (
                <SignUpCta source="lyric_notes" title="Turn this song into flashcards" />
            )}
        </section>
    );
};

export default StudyNotes;
