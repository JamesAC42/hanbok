import Example from '@/components/learn/Example';
import Tutor from '@/components/learn/Tutor';
import TryIt from '@/components/learn/TryIt';
import Link from 'next/link';
import { chip, W, P } from './parts';
import styles from '@/styles/pages/learn.module.scss';

export const meta = {
    slug: 'korean-causative-verbs-i-hi-ri-gi-u-chu',
    language: 'ko',
    title: 'Korean Causative Verbs: 먹이다, 깨우다, 태우다 and -게 하다',
    shortTitle: 'Causative verbs and -게 하다',
    description: 'Learn Korean causative verbs (먹이다, 앉히다, 알리다, 깨우다, 낮추다) and -게 하다 for "make or let someone do". See why 먹였어요 and 먹게 했어요 differ.',
    level: 'Intermediate',
    topic: 'verbs',
    minutes: 11,
    published: '2026-12-22',
    color: 'und',
    grammar: [
        { form: '-이/히/리/기-', label: 'causative: feed, seat, let know' },
        { form: '-우/구/추-', label: 'causative: wake up, lower' },
        { form: '-게 하다', label: 'make someone do, have someone do' },
        { form: '-게 해 주다', label: 'let someone do' },
        { form: '-시키다', label: 'make someone do (for 하다 verbs)' },
    ],
};

export const faq = [
    {
        q: 'What is a causative verb in Korean?',
        a: 'A causative verb means "make someone (or something) do or be something". Many common verbs have one, built with -이-, -히-, -리-, -기-, -우-, -구- or -추-: 먹다 (eat) → 먹이다 (feed), 자다 (sleep) → 재우다 (put to sleep), 낮다 (low) → 낮추다 (lower).',
    },
    {
        q: 'What is the difference between 먹이다 and 먹게 하다?',
        a: '먹이다 is direct: you feed someone yourself, like a parent with a spoon. 먹게 하다 is indirect: you make sure someone eats, but they do the eating. 아이에게 밥을 먹였어요 (I fed my child) vs 아이에게 밥을 먹게 했어요 (I had my child eat).',
    },
    {
        q: 'Is 보이다 passive or causative?',
        a: 'Both. As a passive, it means "be seen, be visible": 산이 보여요 (I can see a mountain). As a causative, it means "show": 사진을 보여 주세요 (please show me the photo). If there is an object with 을/를 and someone doing the showing, it is the causative.',
    },
    {
        q: 'Can every verb become causative?',
        a: 'No. Only some verbs have a causative form, and you have to learn them one by one. For any verb, you can use -게 하다 instead: 가게 하다 (make someone go), 기다리게 하다 (keep someone waiting). Many 하다 verbs use 시키다: 공부시키다 (make someone study).',
    },
];

export const quiz = [
    {
        prompt: '"Please wake me up at 7." 7시에 ___ 주세요.',
        choices: ['깨워', '깨어'],
        answer: 0,
        why: '깨다 is to wake up yourself. To wake someone else up, use the causative 깨우다: 깨워 주세요.',
    },
    {
        prompt: 'You spoon-feed a baby. Which fits better?',
        choices: ['아기에게 밥을 먹였어요.', '아기에게 밥을 먹게 했어요.'],
        answer: 0,
        why: 'You do the feeding yourself, so it is the direct causative 먹이다. 먹게 했어요 sounds like the baby ate on its own because you told it to.',
    },
    {
        prompt: '"Can you show me the photo?" 사진 좀 ___ 주세요.',
        choices: ['봐', '보여'],
        answer: 1,
        why: '보이다 as a causative means "show". 봐 주세요 means "please look at it".',
    },
    {
        prompt: 'You are late to meet a friend. Say "Sorry to keep you waiting."',
        choices: ['오래 기다려서 미안해.', '오래 기다리게 해서 미안해.'],
        answer: 1,
        why: '기다리다 has no causative verb, so use -게 하다: 기다리게 해서 (because I made you wait). 기다려서 미안해 would mean you waited.',
    },
];

export function Body() {
    return (
        <>
            <section className={styles.answerBox}>
                <p className={styles.label}>The short answer</p>
                <p>
                    A causative verb means &ldquo;make someone do something&rdquo;. Many common verbs get one by adding{' '}
                    <span lang="ko">-이-, -히-, -리-, -기-, -우-, -구-</span> or <span lang="ko">-추-</span>:{' '}
                    <span lang="ko">먹다</span> (eat) → <span lang="ko">먹이다</span> (feed). For any verb, you can
                    also use <span lang="ko">-게 하다</span>. The causative verb is usually direct (you do it to them),
                    and <span lang="ko">-게 하다</span> is indirect (you get them to do it).
                </p>
            </section>

            <p>
                You already use some of these without knowing it: <span lang="ko">알려 주세요</span> (let me
                know), <span lang="ko">보여 주세요</span> (show me), <span lang="ko">웃겨요</span> (it&rsquo;s
                funny). Each one is a causative verb built from a simpler verb you know.
            </p>

            <h2 id="forms">1. The causative verbs you will hear most</h2>
            <p>
                Like <Link href="/learn/korean-passive-verbs-i-hi-ri-gi">passive verbs</Link>, causative verbs are
                best learned as words. Notice that <span lang="ko">-이-, -히-, -리-, -기-</span> are the same
                syllables the passive uses, plus <span lang="ko">-우-, -구-, -추-</span>.
            </p>
            <div className={styles.tableWrap}>
                <table className={styles.table}>
                    <thead>
                        <tr><th>Suffix</th><th>Base verb</th><th>Causative</th><th>Polite form</th></tr>
                    </thead>
                    <tbody>
                        <tr><td lang="ko">-이-</td><td lang="ko">먹다 (eat)</td><td lang="ko">먹이다 (feed)</td><td lang="ko">먹여요</td></tr>
                        <tr><td lang="ko">-이-</td><td lang="ko">보다 (see)</td><td lang="ko">보이다 (show)</td><td lang="ko">보여요</td></tr>
                        <tr><td lang="ko">-이-</td><td lang="ko">끓다 (boil)</td><td lang="ko">끓이다 (boil something, cook)</td><td lang="ko">끓여요</td></tr>
                        <tr><td lang="ko">-히-</td><td lang="ko">앉다 (sit)</td><td lang="ko">앉히다 (seat someone)</td><td lang="ko">앉혀요</td></tr>
                        <tr><td lang="ko">-히-</td><td lang="ko">입다 (wear)</td><td lang="ko">입히다 (dress someone)</td><td lang="ko">입혀요</td></tr>
                        <tr><td lang="ko">-히-</td><td lang="ko">읽다 (read)</td><td lang="ko">읽히다 (have someone read)</td><td lang="ko">읽혀요</td></tr>
                        <tr><td lang="ko">-리-</td><td lang="ko">알다 (know)</td><td lang="ko">알리다 (let know, inform)</td><td lang="ko">알려요</td></tr>
                        <tr><td lang="ko">-리-</td><td lang="ko">울다 (cry)</td><td lang="ko">울리다 (make cry)</td><td lang="ko">울려요</td></tr>
                        <tr><td lang="ko">-리-</td><td lang="ko">살다 (live)</td><td lang="ko">살리다 (save a life)</td><td lang="ko">살려요</td></tr>
                        <tr><td lang="ko">-리-</td><td lang="ko">놀다 (play)</td><td lang="ko">놀리다 (tease)</td><td lang="ko">놀려요</td></tr>
                        <tr><td lang="ko">-기-</td><td lang="ko">웃다 (laugh)</td><td lang="ko">웃기다 (make laugh, be funny)</td><td lang="ko">웃겨요</td></tr>
                        <tr><td lang="ko">-기-</td><td lang="ko">씻다 (wash)</td><td lang="ko">씻기다 (wash someone)</td><td lang="ko">씻겨요</td></tr>
                        <tr><td lang="ko">-기-</td><td lang="ko">신다 (put on shoes)</td><td lang="ko">신기다 (put shoes on someone)</td><td lang="ko">신겨요</td></tr>
                        <tr><td lang="ko">-기-</td><td lang="ko">맡다 (take charge of)</td><td lang="ko">맡기다 (leave with someone)</td><td lang="ko">맡겨요</td></tr>
                        <tr><td lang="ko">-우-</td><td lang="ko">깨다 (wake up)</td><td lang="ko">깨우다 (wake someone up)</td><td lang="ko">깨워요</td></tr>
                        <tr><td lang="ko">-우-</td><td lang="ko">자다 (sleep)</td><td lang="ko">재우다 (put to sleep)</td><td lang="ko">재워요</td></tr>
                        <tr><td lang="ko">-우-</td><td lang="ko">타다 (ride)</td><td lang="ko">태우다 (give a ride)</td><td lang="ko">태워요</td></tr>
                        <tr><td lang="ko">-우-</td><td lang="ko">비다 (be empty)</td><td lang="ko">비우다 (empty something)</td><td lang="ko">비워요</td></tr>
                        <tr><td lang="ko">-우-</td><td lang="ko">서다 (stand, stop)</td><td lang="ko">세우다 (stop a car, stand something up)</td><td lang="ko">세워요</td></tr>
                        <tr><td lang="ko">-우-</td><td lang="ko">크다 (grow big)</td><td lang="ko">키우다 (raise, grow)</td><td lang="ko">키워요</td></tr>
                        <tr><td lang="ko">-추-</td><td lang="ko">낮다 (be low)</td><td lang="ko">낮추다 (lower)</td><td lang="ko">낮춰요</td></tr>
                        <tr><td lang="ko">-추-</td><td lang="ko">늦다 (be late)</td><td lang="ko">늦추다 (delay, push back)</td><td lang="ko">늦춰요</td></tr>
                    </tbody>
                </table>
            </div>
            <p>
                <span lang="ko">-구-</span> appears in only a few verbs, such as <span lang="ko">달구다</span> (heat
                up metal or a pan). You can safely skip it for now.
            </p>
            <Tutor>
                Some of these took on a life of their own. <span lang="ko">웃기다</span> is used like an adjective,
                &ldquo;funny&rdquo;: <span lang="ko">진짜 웃겨요</span>. <span lang="ko">살려 주세요</span> is
                &ldquo;Help!&rdquo; And careful: <span lang="ko">태우다</span> also means &ldquo;burn&rdquo;, a
                different verb with the same spelling.
            </Tutor>

            <h2 id="people">2. Doing something to or for someone</h2>
            <p>
                The person you act on usually takes <span lang="ko">을/를</span> (<span lang="ko">아이를 앉혔어요</span>),
                or <span lang="ko">에게/한테</span> when there is also an object (<span lang="ko">아기에게 우유를
                먹였어요</span>). Add <span lang="ko">-아/어 주다</span> for a favor, which is how most requests
                are made.
            </p>
            <Example
                words={[chip(W('사진', 'photo')), chip(W('좀', 'please, a little')), chip(W('보여', 'show (보이다 + 어)', '보이다')), chip(W('주세요', 'please (do for me)', '주다'))]}
                translation="Can you show me the photo?"
            />
            <Example
                words={[chip(W('아기', 'baby'), P('에게', 'to')), chip(W('우유', 'milk'), P('를', 'object')), chip(W('먹였어요', 'fed', '먹이다'))]}
                translation="I fed the baby milk."
            />
            <Example
                words={[chip(W('아이', 'child'), P('를', 'object')), chip(W('의자', 'chair'), P('에', 'on, at')), chip(W('앉혔어요', 'sat (someone) down', '앉히다'))]}
                translation="I sat the child down on the chair."
            />
            <Example
                words={[chip(W('내일', 'tomorrow')), chip(W('아침', 'morning')), chip(W('7시', '7 o\'clock (일곱 시)'), P('에', 'at (time)')), chip(W('깨워', 'wake (someone) up (깨우다 + 어)', '깨우다')), chip(W('주세요', 'please (do for me)', '주다'))]}
                translation="Please wake me up at 7 tomorrow morning."
            />
            <Example
                words={[chip(W('아기', 'baby'), P('를', 'object')), chip(W('재우', 'put to sleep', '재우다'), P('고 나서', 'after')), chip(W('저녁', 'dinner'), P('을', 'object')), chip(W('먹었어요', 'ate', '먹다'))]}
                translation="I had dinner after putting the baby to sleep."
            />
            <Example
                words={[chip(W('집', 'home, house'), P('까지', 'as far as, to')), chip(W('태워', 'give a ride (태우다 + 어)', '태우다')), chip(W('줄게요', 'I will (do for you)', '주다'))]}
                translation="I'll give you a ride home."
            />

            <h2 id="things">3. Changing things, and everyday requests</h2>
            <p>
                Causatives also work on things: you empty a bin, lower the volume, push back a time. Many of the
                most useful ones show up in requests with <span lang="ko">-아/어 주세요</span>.
            </p>
            <Example
                words={[chip(W('결과', 'result'), P('가', 'subject')), chip(W('나오', 'come out', '나오다'), P('면', 'if, when')), chip(W('알려', 'let know (알리다 + 어)', '알리다')), chip(W('주세요', 'please (do for me)', '주다'))]}
                translation="Let me know when you get the results."
            />
            <Example
                words={[chip(W('쓰레기통', 'trash can')), chip(W('좀', 'please, a little')), chip(W('비워', 'empty (비우다 + 어)', '비우다')), chip(W('줄래요', 'will you (do for me)?', '주다'))]}
                translation="Could you empty the trash can?"
            />
            <Example
                words={[chip(W('소리', 'sound, volume')), chip(W('좀', 'please, a little')), chip(W('낮춰', 'lower (낮추다 + 어)', '낮추다')), chip(W('주세요', 'please (do for me)', '주다'))]}
                translation="Please turn the volume down."
            />
            <Example
                words={[chip(W('비', 'rain'), P('가', 'subject')), chip(W('와', 'come (오다 + 아)', '오다'), P('서', 'because')), chip(W('출발', 'departure')), chip(W('시간', 'time'), P('을', 'object')), chip(W('한', 'one')), chip(W('시간', 'hour')), chip(W('늦췄어요', 'pushed back, delayed', '늦추다'))]}
                translation="Because of the rain, we pushed back the departure by an hour."
            />
            <Example
                words={[chip(W('친구', 'friend'), P('가', 'subject')), chip(W('자꾸', 'keeps (doing), again and again')), chip(W('저', 'me (polite)'), P('를', 'object')), chip(W('놀려요', 'teases', '놀리다'))]}
                translation="My friend keeps teasing me."
            />

            <h2 id="ge-hada">4. -게 하다: make or let someone do</h2>
            <p>
                <span lang="ko">-게 하다</span> works with every verb: stem + <span lang="ko">게 하다</span>. It
                means you caused it, but the other person does the action. Add <span lang="ko">-아/어 주다</span>{' '}
                (<span lang="ko">-게 해 주다</span>) and it becomes &ldquo;let someone do&rdquo;, as a favor.
            </p>
            <Example
                words={[chip(W('오래', 'for a long time')), chip(W('기다리', 'wait', '기다리다'), P('게', '(with 하다: make someone)')), chip(W('해', 'do (하다 becomes 해)', '하다'), P('서', 'because')), chip(W('죄송해요', 'I am sorry', '죄송하다'))]}
                translation="Sorry to keep you waiting."
                note="A phrase worth memorizing. 기다리다 has no causative verb, so -게 하다 does the job."
            />
            <Example
                words={[chip(W('엄마', 'mom'), P('가', 'subject')), chip(W('게임', 'video games'), P('을', 'object')), chip(W('한', 'one')), chip(W('시간', 'hour'), P('만', 'only')), chip(W('하', 'do', '하다'), P('게', '(with 하다: let someone)')), chip(W('해', 'do (하다 becomes 해)', '하다')), chip(W('줬어요', 'did for me', '주다'))]}
                translation="Mom let me play games for just one hour."
            />

            <h2 id="direct">5. Direct or indirect: 먹이다 vs 먹게 하다</h2>
            <p>
                When a verb has both forms, they are not the same. The causative verb usually means you do it to the
                person with your own hands. <span lang="ko">-게 하다</span> means you made it happen, but they
                did it themselves.
            </p>
            <div className={styles.tableWrap}>
                <table className={styles.table}>
                    <thead>
                        <tr><th>Causative verb (direct)</th><th>-게 하다 (indirect)</th></tr>
                    </thead>
                    <tbody>
                        <tr><td><span lang="ko">아이에게 밥을 먹였어요</span><br />I fed my child.</td><td><span lang="ko">아이에게 밥을 먹게 했어요</span><br />I had my child eat.</td></tr>
                        <tr><td><span lang="ko">아이에게 옷을 입혔어요</span><br />I dressed my child.</td><td><span lang="ko">아이에게 옷을 입게 했어요</span><br />I had my child get dressed.</td></tr>
                        <tr><td><span lang="ko">아이를 의자에 앉혔어요</span><br />I sat my child on the chair.</td><td><span lang="ko">아이를 의자에 앉게 했어요</span><br />I had my child sit on the chair.</td></tr>
                    </tbody>
                </table>
            </div>
            <Tutor>
                Two more tips. First, many <span lang="ko">하다</span> verbs swap <span lang="ko">하다</span> for{' '}
                <span lang="ko">시키다</span>: <span lang="ko">공부시키다</span> (make someone study),{' '}
                <span lang="ko">청소시키다</span> (make someone clean). Second, <span lang="ko">보이다</span> is
                both passive and causative. <span lang="ko">산이 보여요</span> is &ldquo;I can see a
                mountain&rdquo;, but <span lang="ko">사진을 보여 줘요</span> is &ldquo;I show the photo&rdquo;.
                If there is an object, it is &ldquo;show&rdquo;.
            </Tutor>

            <TryIt placeholder="예: 동생이 아기를 재우고 있어요." />

            <h2 id="next">Keep going</h2>
            <p>
                Song lyrics are full of people who <span lang="ko">울리다</span> (make someone cry) or{' '}
                <span lang="ko">웃기다</span> (make someone laugh). Open a song in{' '}
                <Link href="/lyrics">Hanbok Lyrics</Link> and tap a line to see every verb broken down. For more
                detail, see <Link href="/grammar/ge-hada-make-someone">-게 하다</Link> and{' '}
                <Link href="/grammar/a-juda-for-someone">-아/어 주다</Link>. To see the same suffixes used the other
                way, read <Link href="/learn/korean-passive-verbs-i-hi-ri-gi">passive verbs</Link>.
            </p>
        </>
    );
}
