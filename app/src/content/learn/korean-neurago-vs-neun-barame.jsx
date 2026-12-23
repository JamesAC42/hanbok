import Example from '@/components/learn/Example';
import Tutor from '@/components/learn/Tutor';
import TryIt from '@/components/learn/TryIt';
import Link from 'next/link';
import { chip, W, P } from './parts';
import styles from '@/styles/pages/learn.module.scss';

export const meta = {
    slug: 'korean-neurago-vs-neun-barame',
    language: 'ko',
    title: 'Korean -느라고 vs -는 바람에 vs -아서/어서: Excuses and Reasons',
    shortTitle: '-느라고 vs -는 바람에',
    description: 'Learn three ways to say why something went wrong in Korean: -느라고 (busy doing), -는 바람에 (something sudden happened) and -아서/어서 (plain reason).',
    level: 'Intermediate',
    topic: 'linking',
    minutes: 9,
    published: '2026-12-23',
    color: 'keep',
    grammar: [
        { form: '-느라고', label: 'because I was busy doing (so I couldn\'t, or it was hard)' },
        { form: '-는 바람에', label: 'because something sudden happened (usually a bad result)' },
        { form: '-아서/어서', label: 'because (any plain reason)' },
    ],
};

export const faq = [
    {
        q: 'What is the difference between 느라고 and 아서/어서?',
        a: '-아서/어서 can give any reason. -느라고 gives one kind of reason: you spent your time or energy on an action, so you could not do something else, or it was hard. 일하느라고 전화를 못 받았어요 means "I was busy working, so I missed your call."',
    },
    {
        q: 'What is the difference between 느라고 and 는 바람에?',
        a: 'With -느라고, the cause is something you chose to do. With -는 바람에, the cause is something sudden that you did not plan, often done by someone or something else: 버스가 갑자기 서는 바람에 넘어질 뻔했어요 (the bus stopped suddenly, so I almost fell).',
    },
    {
        q: 'Can 는 바람에 be used for good things?',
        a: 'Rarely. It is mostly for results you did not want. Sometimes it describes a surprise that is not bad, like 친구가 갑자기 찾아오는 바람에 같이 저녁을 먹었어요 (a friend dropped by out of the blue, so we had dinner together). It still sounds like the plan changed.',
    },
    {
        q: 'Is 느라 the same as 느라고?',
        a: 'Yes. 고 is often dropped in speech: 준비하느라 바빴어요. The meaning does not change. You will also hear the polite phrase 준비하시느라 고생하셨어요 (thank you for all your work getting ready).',
    },
];

export const quiz = [
    {
        prompt: '"I was cleaning, so I couldn\'t answer the phone." 청소하___ 전화를 못 받았어요.',
        choices: ['느라고', '는 바람에'],
        answer: 0,
        why: 'Cleaning is something you chose to spend time on, and it kept you from answering. That is -느라고.',
    },
    {
        prompt: '"The bus suddenly broke down, so I was late." 버스가 갑자기 고장 나___ 늦었어요.',
        choices: ['느라고', '는 바람에'],
        answer: 1,
        why: 'A sudden event you did not plan caused a bad result, and the subject changes (버스 → I). Use -는 바람에.',
    },
    {
        prompt: '"I\'m tired, so I want to rest." ___ 쉬고 싶어요.',
        choices: ['피곤하느라고', '피곤해서'],
        answer: 1,
        why: '-느라고 only works with action verbs. 피곤하다 is an adjective, so use -아서/어서: 피곤해서.',
    },
    {
        prompt: 'Which sentence is correct?',
        choices: ['어제 영화 보느라고 숙제를 못 했어요.', '어제 영화 봤느라고 숙제를 못 했어요.'],
        answer: 0,
        why: 'No past tense before -느라고. The past goes on the last verb only: 보느라고 ... 못 했어요.',
    },
];

export function Body() {
    return (
        <>
            <section className={styles.answerBox}>
                <p className={styles.label}>The short answer</p>
                <p>
                    All three explain why something went wrong. Use <span lang="ko">-느라고</span> when you were busy
                    doing something, so you couldn&rsquo;t do something else (<span lang="ko">일하느라고 못
                    갔어요</span>). Use <span lang="ko">-는 바람에</span> when something sudden and unplanned got in
                    the way (<span lang="ko">버스가 고장 나는 바람에 늦었어요</span>). Use{' '}
                    <span lang="ko">-아서/어서</span> for a plain reason (<span lang="ko">아파서 못 갔어요</span>).
                </p>
            </section>

            <p>
                Picture the three of them as three kinds of excuses. &ldquo;I was busy with something&rdquo;,
                &ldquo;something happened out of nowhere&rdquo; and &ldquo;here is the reason&rdquo;. Korean has a
                different ending for each, and picking the right one makes your explanation sound natural. If you
                need a refresher on the general one, read <Link href="/learn/korean-aseo-eoseo-because">-아서/어서</Link>{' '}
                first.
            </p>

            <h2 id="forms">1. How to make them</h2>
            <p>
                <span lang="ko">-느라고</span> and <span lang="ko">-는 바람에</span> go on action verb stems. Stems
                that end in ㄹ drop the ㄹ before both (<span lang="ko">놀다 → 노느라고, 노는 바람에</span>).
                Neither one takes the past tense, even when you talk about yesterday.{' '}
                <span lang="ko">-아서/어서</span> follows the usual vowel rules and works with adjectives too.
            </p>
            <div className={styles.tableWrap}>
                <table className={styles.table}>
                    <thead>
                        <tr><th>Dictionary form</th><th>-느라고</th><th>-는 바람에</th><th>-아서/어서</th></tr>
                    </thead>
                    <tbody>
                        <tr><td lang="ko">보다 (watch)</td><td lang="ko">보느라고</td><td lang="ko">보는 바람에</td><td lang="ko">봐서</td></tr>
                        <tr><td lang="ko">먹다 (eat)</td><td lang="ko">먹느라고</td><td lang="ko">먹는 바람에</td><td lang="ko">먹어서</td></tr>
                        <tr><td lang="ko">놀다 (play, hang out)</td><td lang="ko">노느라고</td><td lang="ko">노는 바람에</td><td lang="ko">놀아서</td></tr>
                        <tr><td lang="ko">준비하다 (prepare)</td><td lang="ko">준비하느라고</td><td lang="ko">준비하는 바람에</td><td lang="ko">준비해서</td></tr>
                        <tr><td lang="ko">바쁘다 (busy)</td><td>not used</td><td>not used</td><td lang="ko">바빠서</td></tr>
                    </tbody>
                </table>
            </div>

            <h2 id="neurago">2. -느라고: busy doing something</h2>
            <p>
                Use <span lang="ko">-느라고</span> when your time or energy went into one action, and so you
                missed something, were late, or had a hard time. The same person does both parts, and the first
                part is something they chose to do. The second part is usually negative:{' '}
                <span lang="ko">못</span>, <span lang="ko">늦다</span>, <span lang="ko">힘들다</span>,{' '}
                <span lang="ko">바쁘다</span>.
            </p>
            <Example
                words={[chip(W('어젯밤', 'last night'), P('에', 'at (time)')), chip(W('시험', 'exam')), chip(W('공부하', 'study', '공부하다'), P('느라고', 'because I was busy ...ing')), chip(W('잠', 'sleep'), P('을', 'object')), chip(W('못', 'could not')), chip(W('잤어요', 'slept', '자다'))]}
                translation="I couldn't sleep last night because I was studying for an exam."
            />
            <Example
                words={[chip(W('친구', 'friend'), P('랑', 'with')), chip(W('얘기하', 'talk', '얘기하다'), P('느라', 'because I was busy ...ing')), chip(W('내릴', 'get off', '내리다')), chip(W('정류장', 'bus stop'), P('을', 'object')), chip(W('지나쳤어요', 'went past, missed', '지나치다'))]}
                translation="I was so busy talking with my friend that I missed my stop."
            />
            <Example
                words={[chip(W('요즘', 'these days')), chip(W('이사', 'moving (house)')), chip(W('준비하', 'prepare', '준비하다'), P('느라', 'because I am busy ...ing')), chip(W('정신', 'mind'), P('이', 'subject')), chip(W('없어요', 'there is none', '없다'))]}
                translation="I'm swamped these days getting ready to move."
                note="정신이 없다 (to have no mind) means to be swamped or frazzled."
            />
            <Example
                words={[chip(W('저녁', 'dinner')), chip(W('준비하시', 'prepare (respectful)', '준비하다'), P('느라', 'because you were busy ...ing')), chip(W('고생', 'hard work, trouble')), chip(W('많으셨어요', 'there was a lot (respectful)', '많다'))]}
                translation="Thank you for all your trouble making dinner."
                note="-느라 고생하셨어요 is a set phrase for thanking someone for their effort."
            />

            <h2 id="baram">3. -는 바람에: something sudden got in the way</h2>
            <p>
                Use <span lang="ko">-는 바람에</span> when something sudden or unexpected caused the result, usually
                one you didn&rsquo;t want. <span lang="ko">바람</span> also means &ldquo;wind&rdquo;, and that is a
                good picture: something blew in and changed your plan. The cause can be someone else, and the result
                has already happened.
            </p>
            <Example
                words={[chip(W('알람', 'alarm'), P('이', 'subject')), chip(W('안', 'not')), chip(W('울리', 'ring, go off', '울리다'), P('는 바람에', 'because (something sudden happened)')), chip(W('지각했어요', 'was late (for work, school)', '지각하다'))]}
                translation="My alarm didn't go off, so I was late."
            />
            <Example
                words={[chip(W('갑자기', 'suddenly')), chip(W('비', 'rain'), P('가', 'subject')), chip(W('쏟아지', 'pour down', '쏟아지다'), P('는 바람에', 'because (something sudden happened)')), chip(W('옷', 'clothes'), P('이', 'subject')), chip(W('다', 'all')), chip(W('젖었어요', 'got wet', '젖다'))]}
                translation="It suddenly started pouring, and my clothes got soaked."
            />
            <Example
                words={[chip(W('옆', 'next to')), chip(W('사람', 'person'), P('이', 'subject')), chip(W('미', 'push (밀다, ㄹ drops)', '밀다'), P('는 바람에', 'because (something sudden happened)')), chip(W('커피', 'coffee'), P('를', 'object')), chip(W('쏟았어요', 'spilled', '쏟다'))]}
                translation="The person next to me pushed me, and I spilled my coffee."
            />
            <Tutor>
                Both <span lang="ko">-느라고</span> and <span lang="ko">-는 바람에</span> explain something that
                already happened, so neither can be followed by a command or &ldquo;let&rsquo;s&rdquo;. For that,
                use <Link href="/learn/korean-eunikka-because">-(으)니까</Link>: <span lang="ko">비가 오니까
                집에 있자</span>.
            </Tutor>

            <h2 id="aseo">4. -아서/어서: the plain reason</h2>
            <p>
                <span lang="ko">-아서/어서</span> is the neutral choice. It works with adjectives, with any subject,
                and with good or bad results. When you just want to state the reason, without the &ldquo;I was
                busy&rdquo; or &ldquo;it happened suddenly&rdquo; feeling, this is the one.
            </p>
            <Example
                words={[chip(W('머리', 'head'), P('가', 'subject')), chip(W('아파', 'hurt (아프다 + 아)', '아프다'), P('서', 'because')), chip(W('일찍', 'early')), chip(W('잤어요', 'slept, went to bed', '자다'))]}
                translation="I had a headache, so I went to bed early."
            />
            <Example
                words={[chip(W('길', 'road'), P('이', 'subject')), chip(W('막혀', 'be jammed (막히다 + 어)', '막히다'), P('서', 'because')), chip(W('늦었어요', 'was late', '늦다'))]}
                translation="The traffic was bad, so I was late."
            />

            <h2 id="compare">5. Side by side: three ways to be late</h2>
            <p>
                The result is the same in every sentence: <span lang="ko">늦었어요</span>, I was late. The ending
                tells the listener what kind of reason it was.
            </p>
            <div className={styles.tableWrap}>
                <table className={styles.table}>
                    <thead>
                        <tr><th>Sentence</th><th>What it says</th></tr>
                    </thead>
                    <tbody>
                        <tr><td lang="ko">화장하느라고 늦었어요.</td><td>I was busy doing my makeup. (my own choice of how to spend the time)</td></tr>
                        <tr><td lang="ko">지하철이 갑자기 멈추는 바람에 늦었어요.</td><td>The subway suddenly stopped. (sudden, not my fault)</td></tr>
                        <tr><td lang="ko">길이 막혀서 늦었어요.</td><td>The traffic was bad. (a plain reason)</td></tr>
                    </tbody>
                </table>
            </div>
            <div className={styles.tableWrap}>
                <table className={styles.table}>
                    <thead>
                        <tr><th></th><th>-느라고</th><th>-는 바람에</th><th>-아서/어서</th></tr>
                    </thead>
                    <tbody>
                        <tr><td>The cause</td><td>something you were busy doing</td><td>something sudden, unplanned</td><td>any reason</td></tr>
                        <tr><td>Who does it</td><td>same person in both parts</td><td>can be someone else</td><td>anyone</td></tr>
                        <tr><td>Before it</td><td>action verbs only</td><td>action verbs only</td><td>verbs, adjectives, nouns</td></tr>
                        <tr><td>The result</td><td>usually couldn&rsquo;t, was hard</td><td>usually bad, already happened</td><td>anything</td></tr>
                    </tbody>
                </table>
            </div>

            <h2 id="mistakes">Common mistakes</h2>
            <ul className={styles.list}>
                <li><strong lang="ko">바쁘느라고</strong> is wrong, because <span lang="ko">바쁘다</span> is an adjective. Say <span lang="ko">바빠서</span>.</li>
                <li><strong lang="ko">넘어지느라고 다쳤어요</strong> sounds strange. Nobody chooses to fall. Say <span lang="ko">넘어져서 다쳤어요</span>.</li>
                <li><strong lang="ko">제가 일하느라고 동생이 밥을 했어요</strong> mixes two subjects. Try <span lang="ko">제가 일하고 있어서 동생이 밥을 했어요</span>.</li>
                <li><strong lang="ko">비가 오는 바람에 내일 못 갈 거예요</strong> is wrong, because the result has not happened yet. Say <span lang="ko">비가 와서 내일 못 갈 것 같아요</span>.</li>
            </ul>

            <TryIt placeholder="예: 게임하느라고 숙제를 못 했어요." />

            <h2 id="next">Keep going</h2>
            <p>
                Listen for <span lang="ko">-느라</span> in interviews, where people explain how busy they have
                been. To see reasons in context, open a song in <Link href="/lyrics">Hanbok Lyrics</Link> and tap
                a line to see every ending explained. For more detail, see{' '}
                <Link href="/grammar/neurago-because-busy">-느라(고)</Link>,{' '}
                <Link href="/grammar/neun-baramne-because">-는 바람에</Link> and{' '}
                <Link href="/grammar/gi-ttaemune-because">-기 때문에</Link>. For a casual spoken
                &ldquo;because&rdquo;, read <Link href="/learn/korean-a-eo-gajigo">-아/어 가지고</Link>.
            </p>
        </>
    );
}
