import Example from '@/components/learn/Example';
import Tutor from '@/components/learn/Tutor';
import TryIt from '@/components/learn/TryIt';
import Link from 'next/link';
import { chip, W, P } from './parts';
import styles from '@/styles/pages/learn.module.scss';

export const meta = {
    slug: 'korean-a-beorida-nota-duda',
    language: 'ko',
    title: 'Korean -아/어 버리다, -아/어 놓다 and -아/어 두다 Explained',
    shortTitle: '-아/어 버리다, 놓다 and 두다',
    description: 'Learn -아/어 버리다 (do it completely, with relief or regret) and -아/어 놓다, -아/어 두다 (do it ahead and leave it). Includes spoken 놨어 and 뒀어.',
    level: 'Intermediate',
    topic: 'verbs',
    minutes: 10,
    published: '2026-12-22',
    color: 'keep',
    grammar: [
        { form: '-아/어 버리다', label: 'do completely (with relief, regret, or "just went and did it")' },
        { form: '-아/어 놓다', label: 'do in advance and leave it that way' },
        { form: '-아/어 두다', label: 'do and keep it that way (for later)' },
        { form: '놨어요 / 뒀어요', label: 'spoken forms of 놓았어요 / 두었어요' },
    ],
};

export const faq = [
    {
        q: 'What does 버리다 mean after a verb?',
        a: 'On its own, 버리다 means "to throw away". After a verb in its 아/어 form, it means the action is completely done, and you have feelings about it: relief (다 끝내 버렸어요, I got it all done) or regret (다 먹어 버렸어요, he ate it all).',
    },
    {
        q: 'What is the difference between 놓다 and 두다?',
        a: 'They are very close, and often both work: 사 놨어요 and 사 뒀어요 both mean "I bought it in advance". 두다 leans a little more toward keeping something for later (알아 두세요, keep it in mind). 놓다 leans toward leaving a state as it is (켜 놓고 잤어요, slept with it left on).',
    },
    {
        q: 'What are 놨어 and 뒀어?',
        a: 'They are the short spoken forms. 놓았어 becomes 놨어, and 두었어 becomes 뒀어. In the present, 놓아요 becomes 놔요 and 두어요 becomes 둬요. You will hear the short forms far more often than the long ones.',
    },
    {
        q: 'Is 잊어버리다 one word?',
        a: 'Yes. 잊어버리다 (forget) and 잃어버리다 (lose) are single words in the dictionary, so they are written without a space. With other verbs, -아/어 버리다 is usually written with a space: 먹어 버리다.',
    },
];

export const quiz = [
    {
        prompt: 'Spoken form of 만들어 놓았어요 = ?',
        choices: ['만들어 놨어요', '만들어 놓어요'],
        answer: 0,
        why: '놓았어요 shortens to 놨어요. The present 놓아요 shortens to 놔요.',
    },
    {
        prompt: '"I lost my phone." = 휴대폰을 ___',
        choices: ['잃어버렸어요', '잃어 놨어요'],
        answer: 0,
        why: '잃어버리다 (lose) is one word, built from 잃다 + 어 버리다. Losing something is never done "in advance", so 놓다 does not fit.',
    },
    {
        prompt: 'You bought drinks before the party. Which fits?',
        choices: ['음료수를 미리 사 놨어요.', '음료수를 미리 사 버렸어요.'],
        answer: 0,
        why: 'You did it ahead, ready for later, so it is 놓다 (or 두다). 사 버렸어요 sounds like you bought them on impulse.',
    },
    {
        prompt: 'Your friend ate the last slice of pizza you wanted. You say: 친구가 마지막 피자를 ___',
        choices: ['먹어 버렸어요.', '먹어 뒀어요.'],
        answer: 0,
        why: '-아/어 버리다 shows it is all gone and you are not happy about it. 먹어 뒀어요 would mean your friend ate ahead of time, on purpose.',
    },
];

export function Body() {
    return (
        <>
            <section className={styles.answerBox}>
                <p className={styles.label}>The short answer</p>
                <p>
                    <span lang="ko">-아/어 버리다</span> means the action is completely done, with relief or regret:{' '}
                    <span lang="ko">다 먹어 버렸어요</span> (I ate it all). <span lang="ko">-아/어 놓다</span> and{' '}
                    <span lang="ko">-아/어 두다</span> mean you did something ahead of time and left it that way:{' '}
                    <span lang="ko">예약해 놨어요</span> (I&rsquo;ve booked it).
                </p>
            </section>

            <p>
                These three are helper verbs. They follow the <span lang="ko">아/어</span> form of a main verb, just
                like <span lang="ko">보다</span> in <Link href="/learn/korean-a-eo-boda-try">-아/어 보다</Link> (try).
                The main verb says what you did. The helper verb says how you feel about it, or what state it left
                things in.
            </p>

            <h2 id="beorida">1. -아/어 버리다: done, gone, and how you feel</h2>
            <p>
                <span lang="ko">버리다</span> means &ldquo;throw away&rdquo;. As a helper, it says an action is
                finished for good. The feeling depends on the situation: relief that a chore is done, regret that
                something is gone, or surprise that someone just went ahead and did it.
            </p>
            <Example
                words={[chip(W('동생', 'younger sibling'), P('이', 'subject')), chip(W('제', 'my (humble)')), chip(W('케이크', 'cake'), P('를', 'object')), chip(W('다', 'all')), chip(W('먹어', 'eat (먹다 + 어)', '먹다')), chip(W('버렸어요', 'completely (and it is gone), past', '버리다'))]}
                translation="My little brother ate all my cake!"
                note="Regret or annoyance: the cake is gone for good."
            />
            <Example
                words={[chip(W('숙제', 'homework'), P('를', 'object')), chip(W('다', 'all')), chip(W('끝내', 'finish (끝내다 + 어)', '끝내다')), chip(W('버렸어요', 'completely (what a relief), past', '버리다'))]}
                translation="I got all my homework done."
                note="Relief: the job is done and off your mind."
            />
            <Example
                words={[chip(W('지갑', 'wallet'), P('을', 'object')), chip(W('잃어버렸어요', 'lost (one word: 잃다 + 어 버리다)', '잃어버리다'))]}
                translation="I lost my wallet."
            />
            <Tutor>
                Said with a sigh, <span lang="ko">가 버렸어요</span> (he just left) sounds hurt or annoyed. The
                helper verb adds feeling that the plain <span lang="ko">갔어요</span> doesn&rsquo;t have. Also
                remember: <span lang="ko">잊어버리다</span> (forget) and <span lang="ko">잃어버리다</span> (lose) are
                written as one word.
            </Tutor>

            <h2 id="nota">2. -아/어 놓다: do it ahead and leave it</h2>
            <p>
                <span lang="ko">놓다</span> means &ldquo;put down&rdquo;. As a helper, it means you did something and
                the result is still there, ready for later. In speech, <span lang="ko">놓아요</span> becomes{' '}
                <span lang="ko">놔요</span> and <span lang="ko">놓았어요</span> becomes <span lang="ko">놨어요</span>.
            </p>
            <Example
                words={[chip(W('식당', 'restaurant')), chip(W('예약해', 'reserve, book (하다 becomes 해)', '예약하다')), chip(W('놨어요', 'did it ahead (short for 놓았어요)', '놓다'))]}
                translation="I've booked the restaurant."
            />
            <Example
                words={[chip(W('음식', 'food'), P('을', 'object')), chip(W('미리', 'in advance')), chip(W('만들어', 'make (만들다 + 어)', '만들다')), chip(W('놨어요', 'did it ahead (short for 놓았어요)', '놓다'))]}
                translation="I made the food in advance."
            />
            <Example
                words={[chip(W('창문', 'window')), chip(W('좀', 'a bit (softens a suggestion)')), chip(W('열어', 'open (열다 + 어)', '열다')), chip(W('놓을까요', 'shall I leave it (that way)?', '놓다'))]}
                translation="Shall I leave the window open?"
            />

            <h2 id="duda">3. -아/어 두다, and 놓다 vs 두다</h2>
            <p>
                <span lang="ko">두다</span> means &ldquo;put, keep&rdquo;. As a helper it is very close to{' '}
                <span lang="ko">놓다</span>, and in many sentences you can use either. In speech,{' '}
                <span lang="ko">두어요</span> becomes <span lang="ko">둬요</span> and <span lang="ko">두었어요</span>{' '}
                becomes <span lang="ko">뒀어요</span>.
            </p>
            <ul className={styles.list}>
                <li><strong>두다</strong> leans toward keeping something for later use: <span lang="ko">알아 두세요</span> (keep it in mind), <span lang="ko">외워 두세요</span> (memorize it for later)</li>
                <li><strong>놓다</strong> leans toward leaving a state as it is, and is a little more casual: <span lang="ko">불을 켜 놓고 잤어요</span> (I slept with the light left on)</li>
                <li><strong>Both</strong> work for preparing ahead: <span lang="ko">표를 사 놨어요 / 사 뒀어요</span></li>
            </ul>
            <Example
                words={[chip(W('이', 'this')), chip(W('단어', 'word'), P('는', 'topic')), chip(W('꼭', 'definitely, be sure to')), chip(W('외워', 'memorize (외우다 + 어)', '외우다')), chip(W('두세요', 'keep it (for later), please', '두다'))]}
                translation="Be sure to memorize this word. You'll need it."
            />
            <Example
                words={[chip(W('표', 'ticket'), P('는', 'topic')), chip(W('미리', 'in advance')), chip(W('사', 'buy (사다 + 아)', '사다')), chip(W('뒀어요', 'kept it ready (short for 두었어요)', '두다'))]}
                translation="I bought the tickets in advance."
            />
            <Example
                words={[chip(W('불', 'light'), P('을', 'object')), chip(W('켜', 'turn on (켜다 + 어)', '켜다')), chip(W('놓', 'leave (it that way)', '놓다'), P('고', 'and')), chip(W('잤어요', 'slept', '자다'))]}
                translation="I fell asleep with the light on."
            />
            <div className={styles.tableWrap}>
                <table className={styles.table}>
                    <thead>
                        <tr><th>Dictionary form</th><th>버리다 (past)</th><th>놓다 (past)</th><th>두다 (past)</th></tr>
                    </thead>
                    <tbody>
                        <tr><td lang="ko">하다 (do)</td><td lang="ko">해 버렸어요</td><td lang="ko">해 놨어요</td><td lang="ko">해 뒀어요</td></tr>
                        <tr><td lang="ko">사다 (buy)</td><td lang="ko">사 버렸어요</td><td lang="ko">사 놨어요</td><td lang="ko">사 뒀어요</td></tr>
                        <tr><td lang="ko">만들다 (make)</td><td lang="ko">만들어 버렸어요</td><td lang="ko">만들어 놨어요</td><td lang="ko">만들어 뒀어요</td></tr>
                        <tr><td lang="ko">쓰다 (write)</td><td lang="ko">써 버렸어요</td><td lang="ko">써 놨어요</td><td lang="ko">써 뒀어요</td></tr>
                        <tr><td lang="ko">닫다 (close)</td><td lang="ko">닫아 버렸어요</td><td lang="ko">닫아 놨어요</td><td lang="ko">닫아 뒀어요</td></tr>
                        <tr><td lang="ko">자르다 (cut)</td><td lang="ko">잘라 버렸어요</td><td lang="ko">잘라 놨어요</td><td lang="ko">잘라 뒀어요</td></tr>
                    </tbody>
                </table>
            </div>
            <p>
                Watch the main verb, not the helper: <span lang="ko">쓰다</span> drops its <span lang="ko">으</span>{' '}
                (<span lang="ko">써</span>), and <span lang="ko">르</span> verbs like <span lang="ko">자르다</span>{' '}
                double the <span lang="ko">ㄹ</span> (<span lang="ko">잘라</span>).
            </p>

            <TryIt placeholder="예: 내일 시험이 있어서 단어를 미리 외워 뒀어요." />

            <h2 id="next">Keep going</h2>
            <p>
                <span lang="ko">-아/어 버리다</span> is a favorite in song lyrics, often for love that is gone
                (<span lang="ko">떠나 버렸어</span>, you left me). Open a song in{' '}
                <Link href="/lyrics">Hanbok Lyrics</Link> and tap a line to see every ending explained. For more
                detail, see <Link href="/grammar/a-beorida-completely">-아/어 버리다</Link>,{' '}
                <Link href="/grammar/a-nota-in-advance">-아/어 놓다</Link>,{' '}
                <Link href="/grammar/go-malda-end-up">-고 말다</Link> and{' '}
                <Link href="/grammar/a-itda-state">-아/어 있다</Link> (a state that stays). For the{' '}
                <span lang="ko">아/어</span> form itself, review the{' '}
                <Link href="/learn/korean-present-tense-a-yo-eo-yo">present tense guide</Link>.
            </p>
        </>
    );
}
