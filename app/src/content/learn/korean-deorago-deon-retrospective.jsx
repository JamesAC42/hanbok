import Example from '@/components/learn/Example';
import Tutor from '@/components/learn/Tutor';
import TryIt from '@/components/learn/TryIt';
import Link from 'next/link';
import { chip, W, P } from './parts';
import styles from '@/styles/pages/learn.module.scss';

export const meta = {
    slug: 'korean-deorago-deon-retrospective',
    language: 'ko',
    title: 'Korean -더라고요 and -던: Telling What You Saw and Remember',
    shortTitle: '-더라고요, -던 and -았/었던',
    description: 'Learn -더라고요 to share what you saw or felt yourself, and the past modifiers -던 and -았/었던. See how they differ from -(으)ㄴ, with clear examples.',
    level: 'Intermediate',
    topic: 'verbs',
    minutes: 11,
    published: '2026-12-22',
    color: 'pink',
    grammar: [
        { form: '-더라고요', label: 'I noticed, I found (something I saw myself; polite)' },
        { form: '-더라', label: 'I noticed, I found (casual)' },
        { form: '-던', label: 'that used to, that was ...ing (repeated or unfinished past)' },
        { form: '-았/었던', label: 'that was, that I once did (finished past, a memory)' },
        { form: '-(으)ㄴ', label: 'that (verb)-ed (plain past modifier)' },
    ],
};

export const faq = [
    {
        q: 'What does 더라고요 mean in Korean?',
        a: '-더라고요 shares something you saw, heard or felt yourself in the past: 그 식당 정말 맛있더라고요 (I went to that restaurant, and it was really good). It is like saying "I found that..." or "I noticed...". It adds to any stem: 가더라고요, 좋더라고요.',
    },
    {
        q: 'What is the difference between 더라고요 and 대요?',
        a: '-더라고요 is what you saw yourself. -대요 is what someone told you. 그 영화 재미있더라고요 means you watched it and liked it. 그 영화 재미있대요 means people say it is good, but you have not seen it.',
    },
    {
        q: 'What is the difference between 던 and 었던?',
        a: '-던 is for something repeated or not finished: 자주 가던 카페 (the cafe I used to go to), 먹던 빵 (the bread I was eating). -았/었던 is for something finished and in the past, often a memory: 작년에 갔던 카페 (the cafe I went to last year).',
    },
    {
        q: 'Can I use 더라고요 about myself?',
        a: 'Not for your own actions: 제가 학교에 가더라고요 sounds wrong, because you know what you did. You can use it for your own feelings or reactions, as if looking back at them: 생각보다 무섭더라고요 (it was scarier than I expected).',
    },
];

export const quiz = [
    {
        prompt: 'You went to Busan and found the sea beautiful. Tell a friend:',
        choices: ['바다가 정말 예쁘더라고요.', '바다가 정말 예쁘대요.'],
        answer: 0,
        why: 'You saw it yourself, so it is 더라고요. 예쁘대요 would mean someone told you it is pretty.',
    },
    {
        prompt: '"The book I was reading" (not finished yet) = ___ 책',
        choices: ['읽던', '읽은'],
        answer: 0,
        why: '-던 shows an action that was going on and was not finished. 읽은 책 is a book you have read.',
    },
    {
        prompt: 'Which sentence sounds wrong?',
        choices: ['제가 어제 학교에 가더라고요.', '동생이 어제 학교에 가더라고요.'],
        answer: 0,
        why: '-더라고요 reports what you noticed about others or the world. You don\'t "notice" your own actions, so say 제가 어제 학교에 갔어요.',
    },
    {
        prompt: '"The restaurant we went to once, last year" = 작년에 ___ 식당',
        choices: ['갔던', '가던'],
        answer: 0,
        why: 'A single finished visit in the past takes -았/었던: 갔던. 가던 식당 means a restaurant you used to go to regularly.',
    },
];

export function Body() {
    return (
        <>
            <section className={styles.answerBox}>
                <p className={styles.label}>The short answer</p>
                <p>
                    <span lang="ko">-더라고요</span> shares something you saw or felt yourself: &ldquo;I noticed
                    that...&rdquo;. <span lang="ko">-던</span> describes a noun with a past action that was repeated or
                    not finished (<span lang="ko">자주 가던 카페</span>). <span lang="ko">-았/었던</span> is for a
                    finished past you look back on (<span lang="ko">작년에 갔던 카페</span>).
                </p>
            </section>

            <p>
                All of these endings share one sound: <span lang="ko">더</span>. It marks a memory, something you
                experienced and are now looking back on. That is why <span lang="ko">-더라고요</span> sounds so
                personal and chatty, and why <span lang="ko">-던</span> often feels a little nostalgic.
            </p>

            <h2 id="deorago">1. -더라고요: &ldquo;I found that...&rdquo;</h2>
            <p>
                Use <span lang="ko">-더라고요</span> to tell someone what you saw, heard or felt when you were
                there. It sounds friendly, like sharing news from your own experience. The form is easy: stem +{' '}
                <span lang="ko">더라고요</span>, for every kind of word.
            </p>
            <ul className={styles.list}>
                <li><strong>Verbs and adjectives:</strong> <span lang="ko">가더라고요, 먹더라고요, 춥더라고요, 맛있더라고요</span></li>
                <li><strong>Nouns:</strong> <span lang="ko">학생이더라고요</span> (after a vowel, the <span lang="ko">이</span> often drops: <span lang="ko">의사더라고요</span>)</li>
                <li><strong>Already done when you saw it:</strong> <span lang="ko">았/었더라고요</span> (<span lang="ko">닫았더라고요</span>)</li>
                <li><strong>Casual:</strong> <span lang="ko">-더라</span> or <span lang="ko">-더라고</span> (<span lang="ko">맛있더라</span>)</li>
            </ul>
            <Example
                words={[chip(W('그', 'that')), chip(W('식당', 'restaurant')), chip(W('가', 'go (가다 + 아)', '가다')), chip(W('봤', 'tried', '보다'), P('는데', 'and (background, after past 았)')), chip(W('정말', 'really')), chip(W('맛있', 'tasty', '맛있다'), P('더라고요', 'I found (something I saw myself, polite)'))]}
                translation="I tried that restaurant, and it was really good."
                note="In speech, particles like 에 are often dropped: 그 식당 가 봤는데."
            />
            <Example
                words={[chip(W('민수', 'Minsu (a name)')), chip(W('씨', 'Mr./Ms. (polite, after a name)'), P('가', 'subject')), chip(W('노래', 'song, singing'), P('를', 'object')), chip(W('정말', 'really')), chip(W('잘하', 'be good at', '잘하다'), P('더라고요', 'I noticed (something I saw myself, polite)'))]}
                translation="Minsu is a really good singer, I noticed."
            />
            <Example
                words={[chip(W('가게', 'shop'), P('에', 'to')), chip(W('갔', 'went', '가다'), P('는데', 'but (background, after past 았)')), chip(W('벌써', 'already')), chip(W('문', 'door'), P('을', 'object')), chip(W('닫았', 'had closed', '닫다'), P('더라고요', 'I found (already done when I got there)'))]}
                translation="I went to the shop, but it had already closed."
            />

            <h2 id="who">2. Who can you say it about?</h2>
            <p>
                Because <span lang="ko">-더라고요</span> means &ldquo;I noticed&rdquo;, it is about other people,
                places and things. You don&rsquo;t notice your own actions, so <span lang="ko">제가 학교에 가더라고요</span>{' '}
                sounds strange. Your own feelings are fine, though, because you discover them:{' '}
                <span lang="ko">생각보다 무섭더라고요</span> (it was scarier than I thought).
            </p>
            <Example
                words={[chip(W('그', 'that')), chip(W('영화', 'movie')), chip(W('진짜', 'really (casual)')), chip(W('무섭', 'scary', '무섭다'), P('더라', 'I found (casual)'))]}
                translation="That movie was really scary."
                note="Casual speech, to a friend. You watched it yourself."
            />
            <Example
                words={[chip(W('한국', 'Korea'), P('은', 'topic')), chip(W('겨울', 'winter'), P('에', 'in (time)')), chip(W('정말', 'really')), chip(W('춥', 'cold', '춥다'), P('더라고요', 'I found (from my own experience)'))]}
                translation="Korea is really cold in winter, I found."
            />
            <Tutor>
                Three look-alikes: <span lang="ko">춥더라고요</span> (I felt it myself),{' '}
                <span lang="ko">춥대요</span> (someone told me), and <span lang="ko">춥데요</span>, a shorter
                spoken form of <span lang="ko">춥더라고요</span>. One letter, <span lang="ko">ㅐ</span> or{' '}
                <span lang="ko">ㅔ</span>, changes &ldquo;I heard&rdquo; into &ldquo;I saw&rdquo;!
            </Tutor>

            <h2 id="deon">3. -던: what used to happen, or was not finished</h2>
            <p>
                <span lang="ko">-던</span> goes before a noun, like the other{' '}
                <Link href="/learn/korean-noun-modifiers">noun modifiers</Link>. It describes an action from the past
                that was repeated (&ldquo;used to&rdquo;) or was still going on and never finished. Add it to any
                stem: <span lang="ko">가던, 먹던, 살던</span>.
            </p>
            <Example
                words={[chip(W('이건', 'this (thing), short for 이것은')), chip(W('제', 'I (humble, before 가)'), P('가', 'subject')), chip(W('어릴', 'young (modifier -(으)ㄹ, before 때)', '어리다')), chip(W('때', 'time, when')), chip(W('자주', 'often')), chip(W('가', 'go', '가다'), P('던', 'that I used to (repeated past)')), chip(W('공원', 'park'), P('이에요', 'is'))]}
                translation="This is the park I used to go to a lot as a kid."
            />
            <Example
                words={[chip(W('제', 'I (humble, before 가)'), P('가', 'subject')), chip(W('마시', 'drink', '마시다'), P('던', 'that I was ...ing (unfinished)')), chip(W('커피', 'coffee')), chip(W('어디', 'where')), chip(W('갔어요', 'went', '가다'))]}
                translation="Where did the coffee I was drinking go?"
                note="The coffee was not finished. With 마신 커피, it would be coffee you already drank."
            />
            <Example
                words={[chip(W('하', 'do', '하다'), P('던', 'that you were ...ing (unfinished)')), chip(W('일', 'work, task')), chip(W('계속하세요', 'please carry on', '계속하다'))]}
                translation="Carry on with what you were doing."
            />

            <h2 id="eotdeon">4. -았/었던 vs -던 vs -(으)ㄴ</h2>
            <p>
                <span lang="ko">-았/었던</span> adds the past tense first, so the action is done and over. It
                often feels like a memory, something that is no longer true now. Compare all three with one verb:
            </p>
            <div className={styles.tableWrap}>
                <table className={styles.table}>
                    <thead>
                        <tr><th>Form</th><th>Example</th><th>Meaning</th><th>Feeling</th></tr>
                    </thead>
                    <tbody>
                        <tr><td lang="ko">-(으)ㄴ</td><td lang="ko">먹은 빵</td><td>the bread I ate</td><td>Plain fact, done</td></tr>
                        <tr><td lang="ko">-던</td><td lang="ko">먹던 빵</td><td>the bread I was eating</td><td>Not finished, or eaten regularly</td></tr>
                        <tr><td lang="ko">-았/었던</td><td lang="ko">먹었던 빵</td><td>the bread I (once) ate</td><td>Done, back then, a memory</td></tr>
                        <tr><td lang="ko">-(으)ㄴ</td><td lang="ko">간 곳</td><td>the place I went</td><td>Plain fact, done</td></tr>
                        <tr><td lang="ko">-던</td><td lang="ko">가던 곳</td><td>the place I used to go</td><td>Regular habit in the past</td></tr>
                        <tr><td lang="ko">-았/었던</td><td lang="ko">갔던 곳</td><td>the place I went (back then)</td><td>Done, a memory</td></tr>
                    </tbody>
                </table>
            </div>
            <Example
                words={[chip(W('작년', 'last year'), P('에', 'in (time)')), chip(W('갔', 'went', '가다'), P('던', 'that (finished past, a memory)')), chip(W('식당', 'restaurant')), chip(W('기억나요', 'do you remember', '기억나다'))]}
                translation="Do you remember the restaurant we went to last year?"
            />
            <Example
                words={[chip(W('어렸을', 'was young (past + -(으)ㄹ, before 때)', '어리다')), chip(W('때', 'time, when')), chip(W('살았', 'lived', '살다'), P('던', 'that (finished past, a memory)')), chip(W('집', 'house'), P('이', 'subject')), chip(W('아직', 'still')), chip(W('있어요', 'is there', '있다'))]}
                translation="The house I lived in as a kid is still there."
            />
            <Tutor>
                For adjectives, <span lang="ko">-았/었던</span> is the usual choice: <span lang="ko">추웠던 겨울</span>{' '}
                (that cold winter), <span lang="ko">예뻤던 그때</span> (back when it was so pretty). If you are
                unsure with a verb, ask yourself: finished and over? <span lang="ko">-았/었던</span>. Repeated or
                cut off? <span lang="ko">-던</span>.
            </Tutor>

            <TryIt placeholder="예: 어제 그 카페에 갔는데 커피가 정말 맛있더라고요." />

            <h2 id="next">Keep going</h2>
            <p>
                Song lyrics love <span lang="ko">-던</span> and <span lang="ko">-았/었던</span>, because songs are
                full of memories. Open a song in <Link href="/lyrics">Hanbok Lyrics</Link> and tap a line to see every
                ending explained. For more detail, see <Link href="/grammar/deora-i-noticed">-더라</Link>,{' '}
                <Link href="/grammar/deon-used-to">-던</Link>, <Link href="/grammar/deonde">-던데</Link> and{' '}
                <Link href="/grammar/deoni">-더니</Link>. To compare &ldquo;I saw&rdquo; with &ldquo;I heard&rdquo;,
                read <Link href="/learn/korean-reported-speech-dago-hada">reported speech (-다고 하다)</Link>, and
                for background with <span lang="ko">는데</span>, see <Link href="/learn/korean-neunde">-는데</Link>.
            </p>
        </>
    );
}
