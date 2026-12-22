import Example from '@/components/learn/Example';
import Tutor from '@/components/learn/Tutor';
import TryIt from '@/components/learn/TryIt';
import Link from 'next/link';
import { chip, W, P } from './parts';
import styles from '@/styles/pages/learn.module.scss';

export const meta = {
    slug: 'korean-reported-speech-dago-hada',
    language: 'ko',
    title: 'Korean Reported Speech: -다고 하다, -냐고, -라고, -자고',
    shortTitle: 'Reported speech (-다고 하다)',
    description: 'Report what people said in Korean: -다고 for statements, -냐고 for questions, -라고 for commands, -자고 for suggestions, plus spoken -대요 and -래요.',
    level: 'Intermediate',
    topic: 'linking',
    minutes: 11,
    published: '2026-12-22',
    color: 'keep',
    grammar: [
        { form: '-ㄴ/는다고 하다', label: 'said that (action verbs, now)' },
        { form: '-다고 하다', label: 'said that (adjectives, 있다/없다, past)' },
        { form: '(이)라고 하다', label: 'said that it is (with a noun)' },
        { form: '-냐고 하다/묻다', label: 'asked if, asked what' },
        { form: '-(으)라고 하다', label: 'told someone to' },
        { form: '-자고 하다', label: 'suggested, said let\'s' },
        { form: '-대요, -래요, -냬요, -재요', label: 'they say, they told me to (spoken short forms)' },
        { form: '달라고 / 주라고', label: 'asked to give (to the speaker / to someone else)' },
    ],
};

export const faq = [
    {
        q: 'What does 다고 하다 mean in Korean?',
        a: '-다고 하다 reports what someone said: "he said that...". 민수가 바쁘다고 했어요 means "Minsu said he was busy". Action verbs take ㄴ다고 or 는다고 in the present (간다고, 먹는다고), and nouns take (이)라고 (학생이라고).',
    },
    {
        q: 'What is the difference between 대요 and 래요?',
        a: 'Both are short spoken forms. 대요 comes from 다고 해요 and reports a statement: 바쁘대요 (they say they are busy). 래요 comes from 라고 해요, so it reports a command (가래요, they told me to go) or a noun (의사래요, they say he is a doctor).',
    },
    {
        q: 'When do you use 달라고 and when 주라고?',
        a: 'Use 달라고 when the person asks for something to be given to themselves: 친구가 책을 빌려 달라고 했어요 (my friend asked me to lend them the book). Use 주라고 when it goes to someone else: 엄마가 이걸 동생한테 주라고 했어요.',
    },
    {
        q: 'Is it 냐고 or 느냐고?',
        a: 'Both are correct. -느냐고 (가느냐고, 먹느냐고) is the older, more formal form you see in writing. In everyday speech and most modern writing, people simply say -냐고: 가냐고, 먹냐고, 좋냐고.',
    },
];

export const quiz = [
    {
        prompt: '먹다 (to eat) + "said that" (now) = ?',
        hint: '먹다 is an action verb.',
        choices: ['먹다고', '먹는다고'],
        answer: 1,
        why: 'Action verbs take ㄴ다고 or 는다고 in the present. 먹 ends in a consonant, so it is 먹는다고. Adjectives take plain 다고: 좋다고.',
    },
    {
        prompt: '"Mom told me to go to bed early." = 엄마가 일찍 ___ 했어요.',
        choices: ['자라고', '자자고'],
        answer: 0,
        why: 'A command is reported with (으)라고: 자라고. 자자고 would mean Mom said "let\'s sleep early".',
    },
    {
        prompt: 'Your friend asked you to lend them money. Which is right?',
        choices: ['친구가 돈을 빌려 달라고 했어요.', '친구가 돈을 빌려 주라고 했어요.'],
        answer: 0,
        why: 'The money goes to the person who asked, so it is 달라고. 주라고 is for giving to someone else.',
    },
    {
        prompt: 'What does 내일 쉰대요 mean?',
        choices: ['They say we have tomorrow off.', 'Let\'s take tomorrow off.'],
        answer: 0,
        why: '쉰대요 is short for 쉰다고 해요: someone said that (we) rest tomorrow. "Let\'s rest" reported would be 쉬재요.',
    },
];

export function Body() {
    return (
        <>
            <section className={styles.answerBox}>
                <p className={styles.label}>The short answer</p>
                <p>
                    To report what someone said, put the sentence in its plain form and add <span lang="ko">고 하다</span>.
                    Statements take <span lang="ko">-다고</span>, questions <span lang="ko">-냐고</span>, commands{' '}
                    <span lang="ko">-(으)라고</span> and suggestions <span lang="ko">-자고</span>. In speech,{' '}
                    <span lang="ko">-다고 해요</span> shrinks to <span lang="ko">-대요</span> (&ldquo;they say&rdquo;).
                </p>
            </section>

            <p>
                Once you can hold a conversation, you need to pass things on: what your friend said, what the teacher
                asked, what your boss told you to do. Korean has no word for &ldquo;that&rdquo; in &ldquo;he said
                that...&rdquo;. Instead, the ending of the reported sentence changes. It looks like a lot of endings,
                but they all follow one idea: plain form + <span lang="ko">고</span> + <span lang="ko">하다</span>.
            </p>

            <h2 id="statements">1. Statements: -다고 하다</h2>
            <p>
                The ending you use depends on the word in front, just like the plain <span lang="ko">-ㄴ다/는다</span>{' '}
                form. Instead of <span lang="ko">하다</span>, you can also use more specific verbs like{' '}
                <span lang="ko">말하다</span> (say) or <span lang="ko">듣다</span> (hear).
            </p>
            <ul className={styles.list}>
                <li><strong>Action verbs, vowel stem:</strong> <span lang="ko">ㄴ다고</span> (<span lang="ko">간다고, 마신다고</span>)</li>
                <li><strong>Action verbs, consonant stem:</strong> <span lang="ko">는다고</span> (<span lang="ko">먹는다고, 읽는다고</span>)</li>
                <li><strong>Stem ending in ㄹ:</strong> drop the <span lang="ko">ㄹ</span>, add <span lang="ko">ㄴ다고</span> (<span lang="ko">산다고, 만든다고</span>)</li>
                <li><strong>Adjectives, 있다, 없다:</strong> <span lang="ko">다고</span> (<span lang="ko">바쁘다고, 춥다고, 맛있다고</span>)</li>
                <li><strong>Any past:</strong> <span lang="ko">았/었다고</span> (<span lang="ko">갔다고, 바빴다고</span>)</li>
                <li><strong>Future:</strong> <span lang="ko">-(으)ㄹ 거라고</span> (<span lang="ko">갈 거라고</span>)</li>
                <li><strong>Nouns:</strong> <span lang="ko">이라고</span> after a consonant, <span lang="ko">라고</span> after a vowel (<span lang="ko">학생이라고, 의사라고</span>)</li>
            </ul>
            <Example
                words={[chip(W('민수', 'Minsu (a name)'), P('가', 'subject')), chip(W('내일', 'tomorrow')), chip(W('부산', 'Busan'), P('에', 'to')), chip(W('간', 'goes', '가다'), P('다고', 'that (reported statement; ㄴ joins a vowel stem)')), chip(W('했어요', 'said', '하다'))]}
                translation="Minsu said he's going to Busan tomorrow."
            />
            <Example
                words={[chip(W('친구', 'friend'), P('가', 'subject')), chip(W('그', 'that')), chip(W('식당', 'restaurant'), P('이', 'subject')), chip(W('정말', 'really')), chip(W('맛있', 'tasty', '맛있다'), P('다고', 'that (reported statement, after 있다)')), chip(W('했어요', 'said', '하다'))]}
                translation="My friend said that restaurant is really good."
            />
            <Example
                words={[chip(W('지수', 'Jisu (a name)'), P('가', 'subject')), chip(W('자기', 'her own (points back to Jisu)')), chip(W('언니', 'older sister (said by a female)'), P('는', 'topic')), chip(W('의사', 'doctor'), P('라고', 'that it is (noun after a vowel)')), chip(W('했어요', 'said', '하다'))]}
                translation="Jisu said her older sister is a doctor."
            />
            <Tutor>
                Notice the tense trick: Korean keeps the tense of the original words. If Minsu said
                &ldquo;I&rsquo;m going&rdquo;, you say <span lang="ko">간다고 했어요</span>, even though English
                changes it to &ldquo;he said he <em>was</em> going&rdquo;.
            </Tutor>

            <h2 id="questions">2. Questions: -냐고 하다, -냐고 묻다</h2>
            <p>
                To report a question, add <span lang="ko">냐고</span> to the stem. It works the same for verbs and
                adjectives. After a noun, it is <span lang="ko">(이)냐고</span>. Instead of{' '}
                <span lang="ko">하다</span>, people often use <span lang="ko">묻다</span> or{' '}
                <span lang="ko">물어보다</span> (ask). Careful: <span lang="ko">묻다</span> is a{' '}
                <span lang="ko">ㄷ</span> verb, so it becomes <span lang="ko">물어요, 물었어요</span>.
            </p>
            <Example
                words={[chip(W('엄마', 'mom'), P('가', 'subject')), chip(W('언제', 'when')), chip(W('집', 'home'), P('에', 'to')), chip(W('오', 'come', '오다'), P('냐고', 'reported question')), chip(W('했어요', 'said (asked)', '하다'))]}
                translation="Mom asked when I'm coming home."
            />
            <Example
                words={[chip(W('선생님', 'teacher'), P('이', 'subject')), chip(W('숙제', 'homework'), P('를', 'object')), chip(W('했', 'did', '하다'), P('냐고', 'reported question (after past 했)')), chip(W('물어보셨어요', 'asked (honorific)', '물어보다'))]}
                translation="The teacher asked if I had done my homework."
            />
            <Example
                words={[chip(W('친구', 'friend'), P('가', 'subject')), chip(W('저', 'me (humble)'), P('한테', 'to')), chip(W('이게', 'this (thing), short for 이것이')), chip(W('뭐', 'what'), P('냐고', 'reported question (noun after a vowel)')), chip(W('물었어요', 'asked', '묻다'))]}
                translation="My friend asked me what this was."
            />

            <h2 id="commands">3. Commands and suggestions: -(으)라고, -자고</h2>
            <p>
                When someone tells you to do something, use <span lang="ko">-(으)라고</span>:{' '}
                <span lang="ko">라고</span> after a vowel or <span lang="ko">ㄹ</span> (<span lang="ko">가라고, 만들라고</span>),{' '}
                <span lang="ko">으라고</span> after a consonant (<span lang="ko">먹으라고</span>). For &ldquo;don&rsquo;t&rdquo;,
                use <span lang="ko">-지 말라고</span>. When someone says &ldquo;let&rsquo;s&rdquo;, use{' '}
                <span lang="ko">-자고</span> after any stem (<span lang="ko">가자고, 먹자고</span>).
            </p>
            <Example
                words={[chip(W('친구', 'friend'), P('가', 'subject')), chip(W('주말', 'weekend'), P('에', 'on (time)')), chip(W('같이', 'together')), chip(W('영화', 'movie')), chip(W('보', 'see, watch', '보다'), P('자고', 'let\'s (reported suggestion)')), chip(W('했어요', 'said', '하다'))]}
                translation="My friend suggested we watch a movie together this weekend."
            />
            <p>
                One pair needs care. With <span lang="ko">주다</span> (give), Korean checks who gets the thing. If it
                goes to the person who made the request, use <span lang="ko">달라고</span>. If it goes to someone
                else, use <span lang="ko">주라고</span>.
            </p>
            <Example
                words={[chip(W('동생', 'younger sibling'), P('이', 'subject')), chip(W('돈', 'money')), chip(W('좀', 'a bit (softens a request)')), chip(W('빌려', 'lend (빌리다 + 어)', '빌리다')), chip(W('달', 'give (to me), only in requests'), P('라고', 'asked to (reported request)')), chip(W('했어요', 'said', '하다'))]}
                translation="My younger sibling asked me to lend them some money."
                note="The money goes to the sibling who asked, so it is 달라고."
            />
            <Example
                words={[chip(W('선생님', 'teacher'), P('이', 'subject')), chip(W('이', 'this')), chip(W('책', 'book'), P('을', 'object')), chip(W('민수', 'Minsu (a name)'), P('한테', 'to')), chip(W('주', 'give', '주다'), P('라고', 'told to (reported command)')), chip(W('하셨어요', 'said (honorific)', '하다'))]}
                translation="The teacher told me to give this book to Minsu."
            />

            <h2 id="short-forms">4. The spoken short forms: -대요, -래요, -냬요, -재요</h2>
            <p>
                In conversation, <span lang="ko">고 해요</span> almost always melts into the ending. These short forms
                are what you will hear most, and they often mean &ldquo;they say&rdquo; or &ldquo;I heard&rdquo;.
                Casual speech drops the <span lang="ko">요</span>: <span lang="ko">간대, 가래</span>.
            </p>
            <div className={styles.tableWrap}>
                <table className={styles.table}>
                    <thead>
                        <tr><th>Type</th><th>Original</th><th>Reported</th><th>Short form</th></tr>
                    </thead>
                    <tbody>
                        <tr><td>Statement (verb)</td><td lang="ko">가요.</td><td lang="ko">간다고 해요</td><td lang="ko">간대요</td></tr>
                        <tr><td>Statement (adjective)</td><td lang="ko">바빠요.</td><td lang="ko">바쁘다고 해요</td><td lang="ko">바쁘대요</td></tr>
                        <tr><td>Statement (past)</td><td lang="ko">갔어요.</td><td lang="ko">갔다고 해요</td><td lang="ko">갔대요</td></tr>
                        <tr><td>Statement (noun)</td><td lang="ko">학생이에요.</td><td lang="ko">학생이라고 해요</td><td lang="ko">학생이래요</td></tr>
                        <tr><td>Question</td><td lang="ko">가요?</td><td lang="ko">가냐고 해요</td><td lang="ko">가냬요</td></tr>
                        <tr><td>Command</td><td lang="ko">가세요.</td><td lang="ko">가라고 해요</td><td lang="ko">가래요</td></tr>
                        <tr><td>Suggestion</td><td lang="ko">가자.</td><td lang="ko">가자고 해요</td><td lang="ko">가재요</td></tr>
                    </tbody>
                </table>
            </div>
            <Example
                words={[chip(W('내일', 'tomorrow')), chip(W('비', 'rain'), P('가', 'subject')), chip(W('온', 'comes, falls', '오다'), P('대요', 'they say (short for ㄴ다고 해요)'))]}
                translation="They say it'll rain tomorrow."
            />
            <Example
                words={[chip(W('사장님', 'boss (honorific)'), P('이', 'subject')), chip(W('빨리', 'quickly')), chip(W('오', 'come', '오다'), P('래요', 'told to (short for 라고 해요)'))]}
                translation="The boss says to come right away."
            />
            <Example
                words={[chip(W('수진이', 'Sujin (a name; 이 is added to names ending in a consonant)'), P('가', 'subject')), chip(W('같이', 'together')), chip(W('점심', 'lunch')), chip(W('먹', 'eat', '먹다'), P('재요', 'let\'s, they say (short for 자고 해요)'))]}
                translation="Sujin wants us to have lunch together."
            />
            <Tutor>
                Watch out for <span lang="ko">래요</span>: it has two jobs. <span lang="ko">가래요</span> is a
                command (&ldquo;they told me to go&rdquo;), but <span lang="ko">의사래요</span> is a noun statement
                (&ldquo;they say he&rsquo;s a doctor&rdquo;). Also, <span lang="ko">대요</span> (I heard) is not{' '}
                <span lang="ko">데요</span> (I saw it myself). There is a link to that one below.
            </Tutor>

            <TryIt placeholder="예: 친구가 내일 같이 커피 마시자고 했어요." />

            <h2 id="next">Keep going</h2>
            <p>
                Reported speech turns up in songs too, often in its short form. Open a song in{' '}
                <Link href="/lyrics">Hanbok Lyrics</Link> and tap a line to see every ending explained. For more detail on
                each form, see <Link href="/grammar/dago-hada-said-that">-다고 하다</Link>,{' '}
                <Link href="/grammar/nyago-hada-asked">-냐고 하다</Link>,{' '}
                <Link href="/grammar/rago-hada-told-to">-(으)라고 하다</Link>,{' '}
                <Link href="/grammar/jago-hada-suggested">-자고 하다</Link> and{' '}
                <Link href="/grammar/daeyo-raeyo-they-say">-대요 / -래요</Link>. To review the plain forms these
                endings are built on, read <Link href="/learn/korean-speech-levels">Korean speech levels</Link>. Then
                compare &ldquo;I heard&rdquo; with &ldquo;I saw it myself&rdquo; in{' '}
                <Link href="/learn/korean-deorago-deon-retrospective">-더라고요 and -던</Link>.
            </p>
        </>
    );
}
