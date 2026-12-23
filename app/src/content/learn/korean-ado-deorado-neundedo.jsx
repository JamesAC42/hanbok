import Example from '@/components/learn/Example';
import Tutor from '@/components/learn/Tutor';
import TryIt from '@/components/learn/TryIt';
import Link from 'next/link';
import { chip, W, P } from './parts';
import styles from '@/styles/pages/learn.module.scss';

export const meta = {
    slug: 'korean-ado-deorado-neundedo',
    language: 'ko',
    title: 'Korean -아도/어도 vs -더라도 vs -는데도: Even If, Even Though',
    shortTitle: 'Even if: -아도, -더라도, -는데도',
    description: 'Learn the difference between -아도/어도 (even if, even though), -더라도 (even if it comes to that) and -(으)ㄴ/는데도 (even though it is true), with clear examples.',
    level: 'Intermediate',
    topic: 'linking',
    minutes: 9,
    published: '2026-12-23',
    color: 'pink',
    grammar: [
        { form: '-아도/어도', label: 'even if, even though (everyday, real or imagined)' },
        { form: '-더라도', label: 'even if (imagined, often unlikely or extreme)' },
        { form: '-(으)ㄴ/는데도', label: 'even though (a real fact, and still)' },
    ],
};

export const faq = [
    {
        q: 'What is the difference between 아도/어도 and 더라도?',
        a: 'Both can mean "even if". -아도/어도 is the everyday form, and it also works for real facts. -더라도 is only for something imagined, and it sounds firmer, as if you are ready for the worst case: 무슨 일이 있더라도 갈게요 (whatever happens, I\'ll go).',
    },
    {
        q: 'What is the difference between 아도/어도 and 는데도?',
        a: '-(으)ㄴ/는데도 is only for real facts: 약을 먹었는데도 아파요 (I took medicine, and it still hurts). It stresses that the result is surprising or frustrating. -아도/어도 can say the same thing, but it can also be a "what if": 약을 먹어도 안 나으면 병원에 가세요.',
    },
    {
        q: 'Can 더라도 be used for the past?',
        a: 'Only for something that did not really happen: 그때 알았더라도 달라지는 건 없었을 거예요 (even if I had known then, nothing would have changed). For a real past fact, use -았/었는데도.',
    },
    {
        q: 'How do I say "no matter how" in Korean?',
        a: 'Put 아무리 before -아도/어도: 아무리 바빠도 (no matter how busy), 아무리 먹어도 (no matter how much I eat). 아무리 also works with -더라도, but -아도/어도 is the most common partner.',
    },
];

export const quiz = [
    {
        prompt: '"Even though I slept ten hours, I\'m still tired." 열 시간이나 ___ 아직 피곤해요.',
        choices: ['자더라도', '잤는데도'],
        answer: 1,
        why: 'You really did sleep ten hours, so it is a fact. -더라도 is only for imagined situations. Use -았/었는데도: 잤는데도.',
    },
    {
        prompt: '"Even if it\'s hard, don\'t give up." ___ 포기하지 마세요.',
        choices: ['힘든데도', '힘들더라도'],
        answer: 1,
        why: 'This is a "what if" with advice after it. -는데도 is for facts and doesn\'t go before a command, so use -더라도 (or 힘들어도).',
    },
    {
        prompt: '덥다 (to be hot) + -아/어도 = ?',
        hint: '덥다 is a ㅂ irregular adjective.',
        choices: ['덥어도', '더워도'],
        answer: 1,
        why: 'Before 어, the ㅂ in 덥다 turns into 우: 더워요, 더워도. With -더라도 there is no vowel, so it stays 덥더라도.',
    },
    {
        prompt: '조용하다 (to be quiet) + -(으)ㄴ/는데도 = ?',
        choices: ['조용하는데도', '조용한데도'],
        answer: 1,
        why: '조용하다 is an adjective, so it takes -(으)ㄴ데도: 조용한데도. -는데도 is for action verbs.',
    },
];

export function Body() {
    return (
        <>
            <section className={styles.answerBox}>
                <p className={styles.label}>The short answer</p>
                <p>
                    <span lang="ko">-아도/어도</span> is the everyday &ldquo;even if, even though&rdquo;, for real or
                    imagined situations (<span lang="ko">비가 와도 갈 거예요</span>). <span lang="ko">-더라도</span> is
                    only for imagined ones, and it sounds firmer: &ldquo;even if it comes to that&rdquo;
                    (<span lang="ko">힘들더라도 포기하지 마세요</span>). <span lang="ko">-(으)ㄴ/는데도</span> is only
                    for real facts: &ldquo;even though it is true, still&rdquo; (<span lang="ko">약을 먹었는데도
                    아파요</span>).
                </p>
            </section>

            <p>
                English uses &ldquo;even if&rdquo; for a what-if and &ldquo;even though&rdquo; for a fact. Korean
                makes a similar split. <span lang="ko">-아도/어도</span> covers both, and the other two each take one
                side. So the question is: is this really happening, or are you imagining it?
            </p>

            <h2 id="forms">1. How to make them</h2>
            <p>
                <span lang="ko">-아도/어도</span> follows the same vowel rules as <span lang="ko">-아요/어요</span>.{' '}
                <span lang="ko">-더라도</span> goes straight on the stem. <span lang="ko">-는데도</span> works like{' '}
                <Link href="/learn/korean-neunde">-는데</Link>: <span lang="ko">-는데도</span> after action verbs,{' '}
                <span lang="ko">-(으)ㄴ데도</span> after adjectives, and <span lang="ko">인데도</span> after nouns.
            </p>
            <div className={styles.tableWrap}>
                <table className={styles.table}>
                    <thead>
                        <tr><th>Dictionary form</th><th>-아도/어도</th><th>-더라도</th><th>-(으)ㄴ/는데도</th></tr>
                    </thead>
                    <tbody>
                        <tr><td lang="ko">가다 (go)</td><td lang="ko">가도</td><td lang="ko">가더라도</td><td lang="ko">가는데도 / 갔는데도</td></tr>
                        <tr><td lang="ko">먹다 (eat)</td><td lang="ko">먹어도</td><td lang="ko">먹더라도</td><td lang="ko">먹는데도 / 먹었는데도</td></tr>
                        <tr><td lang="ko">바쁘다 (busy)</td><td lang="ko">바빠도</td><td lang="ko">바쁘더라도</td><td lang="ko">바쁜데도</td></tr>
                        <tr><td lang="ko">덥다 (hot)</td><td lang="ko">더워도</td><td lang="ko">덥더라도</td><td lang="ko">더운데도</td></tr>
                        <tr><td lang="ko">하다 (do)</td><td lang="ko">해도</td><td lang="ko">하더라도</td><td lang="ko">하는데도 / 했는데도</td></tr>
                        <tr><td lang="ko">학생이다 (be a student)</td><td lang="ko">학생이어도</td><td lang="ko">학생이더라도</td><td lang="ko">학생인데도</td></tr>
                    </tbody>
                </table>
            </div>
            <p>
                After a noun, you will also hear <span lang="ko">이라도</span> for &ldquo;even if it is&rdquo;:{' '}
                <span lang="ko">주말이라도</span> (even if it&rsquo;s the weekend). After a vowel,{' '}
                <span lang="ko">이어도</span> shortens to <span lang="ko">여도</span>: <span lang="ko">친구여도</span>.
            </p>

            <h2 id="ado">2. -아도/어도: the everyday choice</h2>
            <p>
                Use <span lang="ko">-아도/어도</span> when the second part happens no matter what the first part
                says. It works for a what-if, a general truth, or a real fact. With{' '}
                <span lang="ko">아무리</span>, it means &ldquo;no matter how&rdquo;.
            </p>
            <Example
                words={[chip(W('내일', 'tomorrow')), chip(W('비', 'rain'), P('가', 'subject')), chip(W('와', 'come (오다 + 아)', '오다'), P('도', 'even if')), chip(W('등산', 'hiking'), P('은', 'topic, contrast')), chip(W('갈', 'go', '가다')), chip(P('거예요', 'will, going to (polite)'))]}
                translation="Even if it rains tomorrow, I'm still going hiking."
            />
            <Example
                words={[chip(W('아무리', 'no matter how')), chip(W('바빠', 'busy (바쁘다 + 아)', '바쁘다'), P('도', 'even if')), chip(W('아침', 'breakfast'), P('은', 'topic, contrast')), chip(W('꼭', 'always, without fail')), chip(W('먹어요', 'eat', '먹다'))]}
                translation="No matter how busy I am, I always eat breakfast."
            />
            <Example
                words={[chip(W('이', 'this')), chip(W('옷', 'clothes'), P('은', 'topic')), chip(W('빨', 'wash (clothes)', '빨다'), P('아도', 'even if, even when')), chip(W('안', 'not')), chip(W('줄어들어요', 'shrink', '줄어들다'))]}
                translation="These clothes don't shrink, even when you wash them."
            />

            <h2 id="deorado">3. -더라도: even if it comes to that</h2>
            <p>
                Use <span lang="ko">-더라도</span> for a situation you imagine, often one that is unlikely or
                hard. It is stronger than <span lang="ko">-아도/어도</span>, so it is common in advice, promises and
                firm decisions. It is never used for something that is really happening.
            </p>
            <Example
                words={[chip(W('조금', 'a little')), chip(W('늦', 'be late', '늦다'), P('더라도', 'even if')), chip(W('꼭', 'for sure')), chip(W('와', 'come (casual)', '오다'))]}
                translation="Even if you're a little late, make sure you come."
            />
            <Example
                words={[chip(W('결과', 'result'), P('가', 'subject')), chip(W('안', 'not')), chip(W('좋', 'good', '좋다'), P('더라도', 'even if')), chip(W('너무', 'too')), chip(W('실망하', 'be disappointed', '실망하다'), P('지 마세요', 'please don\'t'))]}
                translation="Even if the results aren't good, don't be too disappointed."
            />
            <Example
                words={[chip(W('무슨', 'what, any')), chip(W('일', 'thing, matter'), P('이', 'subject')), chip(W('있', 'there is', '있다'), P('더라도', 'even if')), chip(W('이', 'this')), chip(W('약속', 'promise'), P('은', 'topic')), chip(W('지킬게요', 'I will keep', '지키다'))]}
                translation="Whatever happens, I'll keep this promise."
            />
            <Tutor>
                The <span lang="ko">더</span> in <span lang="ko">-더라도</span> has nothing to do with the
                &ldquo;I saw it&rdquo; <span lang="ko">더</span> in{' '}
                <Link href="/learn/korean-deorago-deon-retrospective">-더라고요</Link>. Treat{' '}
                <span lang="ko">-더라도</span> as one block that means &ldquo;even if&rdquo;.
            </Tutor>

            <h2 id="neundedo">4. -(으)ㄴ/는데도: even though it is true</h2>
            <p>
                Use <span lang="ko">-(으)ㄴ/는데도</span> when the first part is a real fact, and the second part
                happened anyway. It often carries surprise or frustration: &ldquo;I did everything right, and
                still&hellip;&rdquo; The second part is usually a statement, not a request.
            </p>
            <Example
                words={[chip(W('약', 'medicine'), P('을', 'object')), chip(W('먹었', 'took (medicine)', '먹다'), P('는데도', 'even though')), chip(W('머리', 'head'), P('가', 'subject')), chip(W('계속', 'still, keep')), chip(W('아파요', 'hurts', '아프다'))]}
                translation="Even though I took medicine, my head still hurts."
            />
            <Example
                words={[chip(W('열심히', 'hard')), chip(W('연습했', 'practiced', '연습하다'), P('는데도', 'even though')), chip(W('실수', 'mistake'), P('를', 'object')), chip(W('했어요', 'made, did', '하다'))]}
                translation="Even though I practiced hard, I made a mistake."
            />
            <Example
                words={[chip(W('날씨', 'weather'), P('가', 'subject')), chip(W('추운', 'cold', '춥다'), P('데도', 'even though')), chip(W('반팔', 'short sleeves'), P('을', 'object')), chip(W('입고', 'wear and', '입다')), chip(W('나갔어요', 'went out', '나가다'))]}
                translation="It was cold, but he went out in short sleeves anyway."
            />
            <Example
                words={[chip(W('몇', 'how many, several')), chip(W('번', 'times'), P('이나', 'as many as')), chip(W('말했', 'said, told', '말하다'), P('는데도', 'even though')), chip(W('안', 'not')), chip(W('들어요', 'listen', '듣다'))]}
                translation="I've told him several times, and he still won't listen."
            />

            <h2 id="compare">5. Side by side</h2>
            <div className={styles.tableWrap}>
                <table className={styles.table}>
                    <thead>
                        <tr><th>Sentence</th><th>Meaning</th><th>Real or imagined?</th></tr>
                    </thead>
                    <tbody>
                        <tr><td lang="ko">비가 와도 갈 거예요.</td><td>Even if it rains, I&rsquo;ll go.</td><td>Imagined (or real)</td></tr>
                        <tr><td lang="ko">비가 오더라도 갈 거예요.</td><td>Even if it does rain, I&rsquo;m going. (firm)</td><td>Imagined only</td></tr>
                        <tr><td lang="ko">비가 오는데도 나갔어요.</td><td>It was raining, and he went out anyway.</td><td>Real only</td></tr>
                    </tbody>
                </table>
            </div>
            <div className={styles.tableWrap}>
                <table className={styles.table}>
                    <thead>
                        <tr><th></th><th>-아도/어도</th><th>-더라도</th><th>-(으)ㄴ/는데도</th></tr>
                    </thead>
                    <tbody>
                        <tr><td>Real facts</td><td>yes</td><td>no</td><td>yes</td></tr>
                        <tr><td>What-ifs</td><td>yes</td><td>yes</td><td>no</td></tr>
                        <tr><td>Advice or a command after it</td><td>yes</td><td>yes</td><td>no</td></tr>
                        <tr><td>Feeling</td><td>neutral, everyday</td><td>firm, ready for the worst</td><td>surprise, frustration</td></tr>
                    </tbody>
                </table>
            </div>

            <h2 id="mistakes">Common mistakes</h2>
            <ul className={styles.list}>
                <li><strong lang="ko">약을 먹더라도 아직 아파요</strong> treats a real fact as a what-if. Say <span lang="ko">약을 먹었는데도 아직 아파요</span>.</li>
                <li><strong lang="ko">내일 비가 오는데도 갈 거예요</strong> is wrong, because tomorrow&rsquo;s rain is not a fact yet. Say <span lang="ko">비가 와도</span> or <span lang="ko">비가 오더라도</span>.</li>
                <li><strong lang="ko">바쁘는데도</strong> is wrong, because <span lang="ko">바쁘다</span> is an adjective. Say <span lang="ko">바쁜데도</span>.</li>
                <li><strong lang="ko">힘든데도 포기하지 마세요</strong> sounds off, because a command doesn&rsquo;t follow <span lang="ko">-는데도</span>. Say <span lang="ko">힘들어도</span> or <span lang="ko">힘들더라도</span>.</li>
            </ul>

            <TryIt placeholder="예: 피곤해도 운동은 매일 해요." />

            <h2 id="next">Keep going</h2>
            <p>
                Love songs are full of &ldquo;even if&rdquo; lines. Open a song in{' '}
                <Link href="/lyrics">Hanbok Lyrics</Link> and tap a line to see every ending explained. For more
                detail, see <Link href="/grammar/ado-eodo-even-if">-아도/어도</Link>,{' '}
                <Link href="/grammar/deorado-even-if">-더라도</Link> and{' '}
                <Link href="/grammar/neundedo-even-though">-는데도</Link>. To review the base form of{' '}
                <span lang="ko">-는데도</span>, read <Link href="/learn/korean-neunde">-는데</Link>, and for plain
                &ldquo;if&rdquo;, see <Link href="/learn/korean-myeon-if">-(으)면</Link>.
            </p>
        </>
    );
}
