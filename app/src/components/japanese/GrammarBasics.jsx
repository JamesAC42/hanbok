import Link from 'next/link';
import { getJaPattern, jaPatternHref } from '@/content/japanese-grammar';
import own from '@/styles/pages/phrases.module.scss';

// Overview content for the /japanese/grammar hub, which ranks around position 6
// for the head term "japanese grammar" (8.6k impressions in 28 days, Dec 2026).
// A bare list of tiles is thin for that search, so the hub also explains how the
// grammar fits together and where a beginner should start.

// The N5 points to learn first, in a sensible order.
export const START_HERE = [
    'wa-vs-ga', 'wo-particle', 'ni-particle', 'de-particle', 'mo-particle', 'no-particle',
    'desu-da', 'masu-form', 'plain-form', 'nai-form', 'ta-form', 'te-form',
    'te-iru', 'te-kudasai', 'tai', 'kara-because', 'kedo',
];

const P = ({ slug, children }) => {
    const p = getJaPattern(slug);
    if (!p) return children;
    return <Link href={jaPatternHref(p)} lang="ja">{children || p.form}</Link>;
};

export const CONJUGATIONS = [
    { verb: '食べる', reading: 'taberu', group: 'Ru-verb (group 2)', masu: '食べます', te: '食べて', ta: '食べた', nai: '食べない' },
    { verb: '書く', reading: 'kaku', group: 'U-verb (group 1)', masu: '書きます', te: '書いて', ta: '書いた', nai: '書かない' },
    { verb: 'する', reading: 'suru', group: 'Irregular', masu: 'します', te: 'して', ta: 'した', nai: 'しない' },
    { verb: '来る', reading: 'kuru', group: 'Irregular', masu: '来ます (きます)', te: '来て (きて)', ta: '来た (きた)', nai: '来ない (こない)' },
];

export const GRAMMAR_FAQ = [
    {
        q: 'Is Japanese grammar hard?',
        a: 'It is different more than it is hard. Verbs never change for I, you or they, there are no articles and no plurals to agree with, and only two verbs (する and 来る) are irregular. What takes time is the word order, the particles and the two levels of politeness.',
    },
    {
        q: 'What is the basic word order in Japanese?',
        a: 'Subject, object, verb: the verb always comes last. 私は寿司を食べます is literally "I sushi eat". Particles after each word (は, を, に, で) show its job, so the other parts can move around, but the verb stays at the end.',
    },
    {
        q: 'What Japanese grammar should I learn first?',
        a: 'The particles は, が, を, に and で, then です and the ます-form so you can speak politely, then the plain, negative, past and te-forms of verbs. The "Start here" list on this page puts the first 17 points in order. All of them are JLPT N5.',
    },
    {
        q: 'What is the difference between は and が?',
        a: 'は marks the topic: what the sentence is about, often something already known. が marks the subject, often new information or the answer to a question. 私は学生です says "As for me, I am a student"; 私が行きます says "I am the one who will go".',
    },
    {
        q: 'Do I need to learn keigo (honorific Japanese) right away?',
        a: 'No. Start with です and ます, which are polite enough for strangers, shops and work. Keigo proper (いらっしゃる, 申す and the like) is for customers, bosses and formal settings, and most learners pick it up after N3.',
    },
    {
        q: 'How is this list ordered?',
        a: 'Grouped by what the grammar does (particles, verb forms, linking ideas, endings), and within each group from JLPT N5 to N3. N5 is the beginner level, N3 is intermediate.',
    },
];

export function StartHere() {
    const items = START_HERE.map(getJaPattern).filter(Boolean);
    return (
        <section className={own.group} aria-labelledby="start-here">
            <h2 id="start-here" className={own.basicsH2}>Start here: the first {items.length} grammar points</h2>
            <p className={own.groupDek}>New to Japanese? Learn these in this order. They are all JLPT N5 and cover most of what you hear in a simple conversation.</p>
            <ol className={own.startList}>
                {items.map((p) => (
                    <li key={p.slug}>
                        <Link href={jaPatternHref(p)}>
                            <b lang="ja">{p.form}</b> <span>{p.meaning}</span>
                        </Link>
                    </li>
                ))}
            </ol>
        </section>
    );
}

export function HowItWorks() {
    return (
        <section className={`${own.group} ${own.basics}`} aria-labelledby="how-it-works">
            <h2 id="how-it-works" className={own.basicsH2}>How Japanese grammar works, in six rules</h2>

            <h3>1. The verb comes last</h3>
            <p>
                Japanese is subject, object, verb. <span lang="ja">私は寿司を食べます</span> (watashi wa sushi o tabemasu) is
                literally &ldquo;I sushi eat&rdquo;. Whatever else changes, the verb or the です at the end closes the sentence,
                which is why you often have to wait for the last word to know what someone means.
            </p>

            <h3>2. Particles mark each word&rsquo;s job</h3>
            <p>
                Short words after a noun say what it does in the sentence: <P slug="wa-vs-ga">は</P> marks the topic,
                {' '}<P slug="wa-vs-ga">が</P> the subject, <P slug="wo-particle">を</P> the object,
                {' '}<P slug="ni-particle">に</P> a time or destination and <P slug="de-particle">で</P> where something
                happens. Because the particles carry the meaning, word order is loose apart from the verb.
                {' '}<P slug="ni-vs-de">に vs で</P> and <P slug="wa-vs-ga">は vs が</P> are the two pairs learners mix up most.
            </p>

            <h3>3. Verbs change for tense, negation and politeness, never for person</h3>
            <p>
                食べる means I eat, you eat and they eat. Instead of person, the ending changes: past, negative, polite,
                &ldquo;and then&rdquo;. There are two regular groups and only two irregular verbs:
            </p>
            <div className={own.tableWrap}>
                <table className={own.conjTable}>
                    <thead>
                        <tr>
                            <th scope="col">Verb</th>
                            <th scope="col"><P slug="masu-form">Polite (ます)</P></th>
                            <th scope="col"><P slug="te-form">Te-form</P></th>
                            <th scope="col"><P slug="ta-form">Past (た)</P></th>
                            <th scope="col"><P slug="nai-form">Negative (ない)</P></th>
                        </tr>
                    </thead>
                    <tbody>
                        {CONJUGATIONS.map((c) => (
                            <tr key={c.verb}>
                                <th scope="row"><span lang="ja">{c.verb}</span> <small>{c.reading}, {c.group}</small></th>
                                <td lang="ja">{c.masu}</td>
                                <td lang="ja">{c.te}</td>
                                <td lang="ja">{c.ta}</td>
                                <td lang="ja">{c.nai}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <h3>4. Two levels of politeness</h3>
            <p>
                The same sentence has a polite version with <P slug="desu-da">です</P> and <P slug="masu-form">ます</P> for
                strangers, shops and work, and a <P slug="plain-form">plain version</P> with だ and dictionary forms for
                friends and family. 行きます and 行く both mean &ldquo;I&rsquo;ll go&rdquo;. Learners usually start
                polite, and anime and manga are mostly plain.
            </p>

            <h3>5. Leave out what is obvious</h3>
            <p>
                Japanese drops the subject, the object and even the topic when the context already makes them clear.
                {' '}<span lang="ja">行く？ うん、行く。</span> (&ldquo;Going?&rdquo; &ldquo;Yeah, going.&rdquo;) is a complete,
                natural exchange. Using 私 or あなた in every sentence sounds stiff.
            </p>

            <h3>6. The te-form connects almost everything</h3>
            <p>
                The <P slug="te-form">te-form</P> joins actions (&ldquo;eat and then go&rdquo;), makes requests with
                {' '}<P slug="te-kudasai">てください</P> and builds ongoing actions with <P slug="te-iru">ている</P>.
                Helpers like <P slug="te-shimau" /> and <P slug="te-miru" /> sit after it too, so learning it well early
                pays off in every later chapter.
            </p>
        </section>
    );
}
