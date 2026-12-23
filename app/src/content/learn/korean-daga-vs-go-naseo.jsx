import Example from '@/components/learn/Example';
import Tutor from '@/components/learn/Tutor';
import TryIt from '@/components/learn/TryIt';
import Link from 'next/link';
import { chip, W, P } from './parts';
import styles from '@/styles/pages/learn.module.scss';

export const meta = {
    slug: 'korean-daga-vs-go-naseo',
    language: 'ko',
    title: 'Korean -다가 vs -고 나서 vs -았/었다가: While, After, Then',
    shortTitle: '-다가 vs -고 나서 vs -았/었다가',
    description: 'Learn the difference between -다가 (while doing, then), -고 나서 (after finishing) and -았/었다가 (did it, then), with side-by-side examples and common mistakes.',
    level: 'Intermediate',
    topic: 'linking',
    minutes: 9,
    published: '2026-12-23',
    color: 'und',
    grammar: [
        { form: '-다가', label: 'while doing A, then B (A stops or gets interrupted)' },
        { form: '-고 나서', label: 'after finishing A, then B' },
        { form: '-았/었다가', label: 'did A, and then B (A is undone, or B happens because of it)' },
    ],
};

export const faq = [
    {
        q: 'What is the difference between 다가 and 고 나서?',
        a: '-다가 means you were in the middle of A when B started: 영화를 보다가 잠들었어요 (I fell asleep while watching a movie). The movie was not finished. -고 나서 means A was completely done before B: 영화를 보고 나서 잤어요 (I went to bed after the movie).',
    },
    {
        q: 'What is the difference between 가다가 and 갔다가?',
        a: '가다가 means "on the way": 학교에 가다가 친구를 만났어요 (I ran into a friend on my way to school). 갔다가 means you got there, and then something else happened: 학교에 갔다가 집에 왔어요 (I went to school and then came home).',
    },
    {
        q: 'Can 다가 have a different subject in each part?',
        a: 'Usually not. With -다가, the same person does both actions. If someone else does the second action, use -는데 instead: 제가 공부하고 있는데 친구가 전화했어요 (I was studying when my friend called).',
    },
    {
        q: 'Is 고 나서 the same as 고 or 은 후에?',
        a: 'They are close. -고 simply puts actions in order. -고 나서 adds "only after A was finished". -(으)ㄴ 후에 also means "after", and it is a bit more formal, so you see it often in writing.',
    },
];

export const quiz = [
    {
        prompt: '"I fell asleep while reading a book." 책을 ___ 잠들었어요.',
        choices: ['읽다가', '읽고 나서'],
        answer: 0,
        why: 'You fell asleep in the middle of reading, so use -다가. 읽고 나서 would mean you finished the book first.',
    },
    {
        prompt: '"I\'ll stop by the bank and come back." 은행에 ___ 올게요.',
        choices: ['가다가', '갔다가'],
        answer: 1,
        why: 'You will get to the bank and then come back, so use -았/었다가: 갔다가. 가다가 means "on the way to the bank".',
    },
    {
        prompt: '"Brush your teeth after you eat." 밥을 ___ 이를 닦으세요.',
        choices: ['먹다가', '먹고 나서'],
        answer: 1,
        why: 'You finish eating first, then brush, so use -고 나서. 먹다가 would mean brushing your teeth in the middle of the meal.',
    },
    {
        prompt: '눕다 (to lie down) + -았/었다가 = ?',
        hint: '눕다 is a ㅂ irregular verb.',
        choices: ['눕었다가', '누웠다가'],
        answer: 1,
        why: 'Before 어, the ㅂ in 눕다 turns into 우: 누워요, 누웠어요, 누웠다가. With -다가 there is no vowel, so it stays 눕다가.',
    },
];

export function Body() {
    return (
        <>
            <section className={styles.answerBox}>
                <p className={styles.label}>The short answer</p>
                <p>
                    <span lang="ko">-다가</span> means you were in the middle of A when you switched to B
                    (<span lang="ko">보다가 잠들었어요</span>, fell asleep while watching).{' '}
                    <span lang="ko">-고 나서</span> means A was completely finished, then B
                    (<span lang="ko">먹고 나서</span>, after eating). <span lang="ko">-았/었다가</span> means A was
                    done, and then it got undone or led to B (<span lang="ko">열었다가 닫았어요</span>, opened it and
                    then closed it).
                </p>
            </section>

            <p>
                All three link two actions in time, so they are easy to mix up. The question to ask is simple: was
                the first action still going on, finished and over, or finished and then reversed? If you know{' '}
                <Link href="/learn/korean-go-and-then">-고 (and then)</Link>, you already have the base for{' '}
                <span lang="ko">-고 나서</span>.
            </p>

            <h2 id="forms">1. How to make them</h2>
            <p>
                <span lang="ko">-다가</span> and <span lang="ko">-고 나서</span> go straight on the stem, with no
                changes. For <span lang="ko">-았/었다가</span>, make the past form first (<span lang="ko">갔-,
                먹었-, 했-</span>), then add <span lang="ko">다가</span>. The past tense only goes on the last verb
                of the sentence.
            </p>
            <div className={styles.tableWrap}>
                <table className={styles.table}>
                    <thead>
                        <tr><th>Dictionary form</th><th>-다가</th><th>-고 나서</th><th>-았/었다가</th></tr>
                    </thead>
                    <tbody>
                        <tr><td lang="ko">가다 (go)</td><td lang="ko">가다가</td><td lang="ko">가고 나서</td><td lang="ko">갔다가</td></tr>
                        <tr><td lang="ko">먹다 (eat)</td><td lang="ko">먹다가</td><td lang="ko">먹고 나서</td><td lang="ko">먹었다가</td></tr>
                        <tr><td lang="ko">듣다 (listen)</td><td lang="ko">듣다가</td><td lang="ko">듣고 나서</td><td lang="ko">들었다가</td></tr>
                        <tr><td lang="ko">눕다 (lie down)</td><td lang="ko">눕다가</td><td lang="ko">눕고 나서</td><td lang="ko">누웠다가</td></tr>
                        <tr><td lang="ko">하다 (do)</td><td lang="ko">하다가</td><td lang="ko">하고 나서</td><td lang="ko">했다가</td></tr>
                    </tbody>
                </table>
            </div>
            <p>
                In speech, <span lang="ko">-다가</span> often shortens to <span lang="ko">-다</span>:{' '}
                <span lang="ko">자다 깼어요</span> (I was sleeping and woke up), and{' '}
                <span lang="ko">갔다가</span> to <span lang="ko">갔다</span>: <span lang="ko">갔다 올게요</span>.
            </p>

            <h2 id="daga">2. -다가: in the middle of something</h2>
            <p>
                Use <span lang="ko">-다가</span> when the first action was still going on and then stopped,
                changed or got interrupted. It is very common for small accidents (&ldquo;I tripped while
                walking&rdquo;) and for stops on the way somewhere.
            </p>
            <Example
                words={[chip(W('영화', 'movie'), P('를', 'object')), chip(W('보', 'watch', '보다'), P('다가', 'while ...ing, then')), chip(W('잠들었어요', 'fell asleep', '잠들다'))]}
                translation="I fell asleep while watching a movie."
            />
            <Example
                words={[chip(W('집', 'home'), P('에', 'to')), chip(W('가', 'go', '가다'), P('다가', 'on the way, then')), chip(W('편의점', 'convenience store'), P('에', 'to')), chip(W('들렀어요', 'stopped by', '들르다'))]}
                translation="I stopped by a convenience store on my way home."
            />
            <Example
                words={[chip(W('계단', 'stairs'), P('을', 'object')), chip(W('내려가', 'go down', '내려가다'), P('다가', 'while ...ing, then')), chip(W('넘어졌어요', 'fell down', '넘어지다'))]}
                translation="I fell while going down the stairs."
                note="-다가 + a bad result often means the accident happened during the action."
            />
            <Example
                words={[chip(W('공부하', 'study', '공부하다'), P('다가', 'was ...ing, then')), chip(W('잠깐', 'for a moment')), chip(W('쉬', 'rest', '쉬다'), P('는', 'that is ...ing')), chip(W('중', 'middle'), P('이에요', 'is'))]}
                translation="I was studying, and now I'm taking a short break."
            />

            <h2 id="go-naseo">3. -고 나서: after it is finished</h2>
            <p>
                Use <span lang="ko">-고 나서</span> when the first action is fully complete before the second one
                starts. It puts weight on &ldquo;first finish this&rdquo;. That makes it natural for instructions
                and routines.
            </p>
            <Example
                words={[chip(W('숙제', 'homework'), P('를', 'object')), chip(W('다', 'all')), chip(W('하', 'do', '하다'), P('고 나서', 'after finishing')), chip(W('게임해', 'play games (casual)', '게임하다'))]}
                translation="Play games after you finish all your homework."
                note="Casual speech, like a parent to a child. Commands are fine after -고 나서."
            />
            <Example
                words={[chip(W('식사', 'meal'), P('를', 'object')), chip(W('하', 'do', '하다'), P('고 나서', 'after finishing')), chip(W('이', 'this')), chip(W('약', 'medicine'), P('을', 'object')), chip(W('드세요', 'please take (respectful)', '드시다'))]}
                translation="Please take this medicine after your meal."
            />
            <Example
                words={[chip(W('그', 'that')), chip(W('책', 'book'), P('을', 'object')), chip(W('읽', 'read', '읽다'), P('고 나서', 'after finishing')), chip(W('생각', 'thought, opinion'), P('이', 'subject')), chip(W('바뀌었어요', 'changed', '바뀌다'))]}
                translation="After reading that book, I changed my mind."
            />

            <h2 id="eotdaga">4. -았/었다가: did it, and then</h2>
            <p>
                Use <span lang="ko">-았/었다가</span> when the first action was completed, and then something
                happened in that state. Often the action gets undone: you open something and close it, buy something
                and return it, go somewhere and come back. It can also mean that doing A led to a bad result B.
            </p>
            <Example
                words={[chip(W('창문', 'window'), P('을', 'object')), chip(W('열', 'open', '열다'), P('었다가', 'opened, and then')), chip(W('추워', 'cold (춥다 + 어)', '춥다'), P('서', 'because')), chip(W('다시', 'again')), chip(W('닫았어요', 'closed', '닫다'))]}
                translation="I opened the window, but it was cold, so I closed it again."
            />
            <Example
                words={[chip(W('편의점', 'convenience store'), P('에', 'to')), chip(W('갔', 'went', '가다'), P('다가', 'and then (after getting there)')), chip(W('올게요', 'I will come (back)', '오다'))]}
                translation="I'll go to the convenience store and come right back."
                note="갔다가 올게요 (or 갔다 올게요) is the everyday way to say you are popping out."
            />
            <Example
                words={[chip(W('신발', 'shoes'), P('을', 'object')), chip(W('샀', 'bought', '사다'), P('다가', 'and then')), chip(W('사이즈', 'size'), P('가', 'subject')), chip(W('안', 'not')), chip(W('맞아', 'fit (맞다 + 아)', '맞다'), P('서', 'because')), chip(W('환불했어요', 'got a refund', '환불하다'))]}
                translation="I bought some shoes, but they didn't fit, so I got a refund."
            />
            <Example
                words={[chip(W('우산', 'umbrella')), chip(W('없이', 'without')), chip(W('나갔', 'went out', '나가다'), P('다가', 'and then (as a result)')), chip(W('비', 'rain'), P('를', 'object')), chip(W('다', 'completely')), chip(W('맞았어요', 'got hit by (rain)', '맞다'))]}
                translation="I went out without an umbrella and got caught in the rain."
            />
            <Tutor>
                The one-letter difference matters. <span lang="ko">은행에 가다가</span> is &ldquo;on the way to
                the bank&rdquo; (you never got there). <span lang="ko">은행에 갔다가</span> is &ldquo;I went to
                the bank, and then&rdquo; (you were there first).
            </Tutor>

            <h2 id="compare">5. Side by side</h2>
            <p>
                Here is one verb, <span lang="ko">보다</span> (watch), with all three endings. Notice what
                happened to the movie each time.
            </p>
            <div className={styles.tableWrap}>
                <table className={styles.table}>
                    <thead>
                        <tr><th>Sentence</th><th>Meaning</th><th>The first action</th></tr>
                    </thead>
                    <tbody>
                        <tr><td lang="ko">영화를 보다가 나왔어요.</td><td>I walked out in the middle of the movie.</td><td>Not finished</td></tr>
                        <tr><td lang="ko">영화를 보고 나서 밥을 먹었어요.</td><td>After the movie, we ate.</td><td>Finished, then the next thing</td></tr>
                        <tr><td lang="ko">무서운 영화를 봤다가 잠을 못 잤어요.</td><td>I watched a scary movie and then couldn&rsquo;t sleep.</td><td>Finished, and it led to something</td></tr>
                    </tbody>
                </table>
            </div>

            <h2 id="mistakes">Common mistakes</h2>
            <ul className={styles.list}>
                <li><strong lang="ko">샤워하다가 옷을 입었어요</strong> means you got dressed in the middle of your shower. If you finished first, say <span lang="ko">샤워하고 나서 옷을 입었어요</span>.</li>
                <li><strong lang="ko">제가 자다가 동생이 들어왔어요</strong> sounds wrong, because the subject changes. With a new subject, use <span lang="ko">-는데</span>: <span lang="ko">제가 자고 있는데 동생이 들어왔어요</span>.</li>
                <li><strong lang="ko">먹었고 나서</strong> is never right. No past tense before <span lang="ko">-고 나서</span>: <span lang="ko">먹고 나서 설거지했어요</span>.</li>
                <li><strong lang="ko">잠깐 나가다가 올게요</strong> means &ldquo;I&rsquo;ll come back while going out&rdquo;, which makes no sense. You go first, then come back: <span lang="ko">잠깐 나갔다가 올게요</span>.</li>
            </ul>

            <TryIt placeholder="예: 회사에 가다가 커피를 샀어요." />

            <h2 id="next">Keep going</h2>
            <p>
                Stories in K-dramas and songs jump from one action to the next with these endings all the time.
                Open a song in <Link href="/lyrics">Hanbok Lyrics</Link> and tap a line to see every ending
                explained. For more detail, see <Link href="/grammar/daga-while-then">-다가</Link>,{' '}
                <Link href="/grammar/go-naseo-after">-고 나서</Link> and{' '}
                <Link href="/grammar/eun-hue-after">-(으)ㄴ 후에</Link>. To review the basics, go back to{' '}
                <Link href="/learn/korean-go-and-then">-고 (and then)</Link>.
            </p>
        </>
    );
}
