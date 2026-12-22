import Example from '@/components/learn/Example';
import Tutor from '@/components/learn/Tutor';
import TryIt from '@/components/learn/TryIt';
import Link from 'next/link';
import { chip, W, P } from './parts';
import styles from '@/styles/pages/learn.module.scss';

export const meta = {
    slug: 'korean-passive-verbs-i-hi-ri-gi',
    language: 'ko',
    title: 'Korean Passive Verbs: 보이다, 열리다, 잡히다 and -아/어지다',
    shortTitle: 'Passive verbs (-이/히/리/기-)',
    description: 'Learn Korean passive verbs with -이/히/리/기- (보이다, 닫히다, 열리다, 끊기다) and -아/어지다. See when Korean skips the passive or uses -게 되다 instead.',
    level: 'Intermediate',
    topic: 'verbs',
    minutes: 11,
    published: '2026-12-22',
    color: 'keep',
    grammar: [
        { form: '-이/히/리/기-', label: 'passive: be seen, be closed, be opened' },
        { form: '-아/어지다', label: 'get (done), be made (general passive)' },
        { form: '-되다', label: 'passive of 하다 verbs: be canceled, be decided' },
        { form: '-게 되다', label: 'end up, come to (how things turned out)' },
    ],
};

export const faq = [
    {
        q: 'How do you make the passive in Korean?',
        a: 'Many common verbs have their own passive form with -이-, -히-, -리- or -기- added to the stem: 보다 → 보이다, 닫다 → 닫히다, 열다 → 열리다, 끊다 → 끊기다. Verbs without one can often use -아/어지다 (만들어지다, 지워지다), and 하다 verbs swap 하다 for 되다 (취소되다).',
    },
    {
        q: 'What is the difference between 보다 and 보이다?',
        a: '보다 is to look or watch: you do it on purpose. 보이다 is to be seen or be visible: it just comes into view. So "I can\'t see the board" is 칠판이 안 보여요, not 칠판을 안 봐요 (I don\'t look at the board). 듣다 and 들리다 work the same way: 잘 안 들려요 means "I can\'t hear well".',
    },
    {
        q: 'How do you know if it is 이, 히, 리 or 기?',
        a: 'There is no rule that always works, so learn each passive verb as a word. A rough pattern: -히- often follows ㄱ, ㄷ, ㅂ, ㅈ (먹히다, 닫히다, 잡히다), -리- follows ㄹ (열리다, 팔리다), and -기- often follows ㄴ, ㅁ, ㅅ (안기다, 쫓기다). Many verbs have no passive form at all, so do not make one up.',
    },
    {
        q: 'Do Koreans use the passive as much as English?',
        a: 'No. English uses the passive a lot ("The shop is closed on Mondays", "I was sent to Japan"). Korean often says the same thing with an active verb (가게가 월요일에 문을 닫아요) or with -게 되다 (일본에 가게 됐어요). Use the passive when the thing that happened matters more than who did it.',
    },
];

export const quiz = [
    {
        prompt: 'The door opened by itself. 문이 저절로 ___.',
        choices: ['열었어요', '열렸어요'],
        answer: 1,
        why: 'Nobody opened it, so you need the passive 열리다: 열렸어요. 열었어요 needs someone who opened the door.',
    },
    {
        prompt: 'On a bad phone line, you can\'t hear the other person. Say:',
        choices: ['잘 안 들려요.', '잘 안 들어요.'],
        answer: 0,
        why: '들리다 is "be heard, be audible". 잘 안 들어요 would mean someone does not listen, like a child who ignores advice.',
    },
    {
        prompt: '"The thief was caught by the police." 도둑이 경찰___ 잡혔어요.',
        hint: 'The police are people.',
        choices: ['에게', '을'],
        answer: 0,
        why: 'With a passive verb, the person who does the action takes 에게 or 한테. The thing it happens to is the subject: 도둑이.',
    },
    {
        prompt: 'Your flight was canceled. Which is correct?',
        choices: ['비행기가 취소됐어요.', '비행기가 취소해졌어요.'],
        answer: 0,
        why: 'For 하다 verbs, swap 하다 for 되다: 취소하다 (cancel) → 취소되다 (be canceled). 취소해지다 is not used.',
    },
];

export function Body() {
    return (
        <>
            <section className={styles.answerBox}>
                <p className={styles.label}>The short answer</p>
                <p>
                    Many Korean verbs turn passive by adding <span lang="ko">-이-, -히-, -리-</span> or{' '}
                    <span lang="ko">-기-</span> to the stem: <span lang="ko">닫다</span> (close) →{' '}
                    <span lang="ko">닫히다</span> (be closed). Other verbs use <span lang="ko">-아/어지다</span>, and{' '}
                    <span lang="ko">하다</span> verbs use <span lang="ko">되다</span>. Korean uses the passive less than
                    English, so many English passives become active sentences in Korean.
                </p>
            </section>

            <p>
                In a passive sentence, the subject is the thing something happens to: &ldquo;the door was
                closed&rdquo;, &ldquo;the bread sold out&rdquo;. Korean has no single passive ending like English
                &ldquo;be + -ed&rdquo;. Instead, many everyday verbs have a passive partner that you learn as its
                own word.
            </p>

            <h2 id="forms">1. The passive verbs you will hear most</h2>
            <p>
                The passive form adds one syllable to the stem, then conjugates like any other verb. Which syllable
                it takes is not fully predictable, so learn these as vocabulary. All of them end in{' '}
                <span lang="ko">이</span>, so the polite form is <span lang="ko">-여요</span> and the past is{' '}
                <span lang="ko">-였어요</span> (<span lang="ko">보여요, 열렸어요</span>).
            </p>
            <div className={styles.tableWrap}>
                <table className={styles.table}>
                    <thead>
                        <tr><th>Suffix</th><th>Active</th><th>Passive</th><th>Polite past</th></tr>
                    </thead>
                    <tbody>
                        <tr><td lang="ko">-이-</td><td lang="ko">보다 (see)</td><td lang="ko">보이다 (be seen, be visible)</td><td lang="ko">보였어요</td></tr>
                        <tr><td lang="ko">-이-</td><td lang="ko">놓다 (put)</td><td lang="ko">놓이다 (be put, be placed)</td><td lang="ko">놓였어요</td></tr>
                        <tr><td lang="ko">-히-</td><td lang="ko">먹다 (eat)</td><td lang="ko">먹히다 (be eaten)</td><td lang="ko">먹혔어요</td></tr>
                        <tr><td lang="ko">-히-</td><td lang="ko">닫다 (close)</td><td lang="ko">닫히다 (be closed)</td><td lang="ko">닫혔어요</td></tr>
                        <tr><td lang="ko">-히-</td><td lang="ko">잡다 (catch)</td><td lang="ko">잡히다 (be caught)</td><td lang="ko">잡혔어요</td></tr>
                        <tr><td lang="ko">-히-</td><td lang="ko">막다 (block)</td><td lang="ko">막히다 (be blocked)</td><td lang="ko">막혔어요</td></tr>
                        <tr><td lang="ko">-리-</td><td lang="ko">열다 (open)</td><td lang="ko">열리다 (be opened)</td><td lang="ko">열렸어요</td></tr>
                        <tr><td lang="ko">-리-</td><td lang="ko">듣다 (hear)</td><td lang="ko">들리다 (be heard, be audible)</td><td lang="ko">들렸어요</td></tr>
                        <tr><td lang="ko">-리-</td><td lang="ko">팔다 (sell)</td><td lang="ko">팔리다 (be sold)</td><td lang="ko">팔렸어요</td></tr>
                        <tr><td lang="ko">-리-</td><td lang="ko">물다 (bite)</td><td lang="ko">물리다 (be bitten)</td><td lang="ko">물렸어요</td></tr>
                        <tr><td lang="ko">-기-</td><td lang="ko">안다 (hug, hold)</td><td lang="ko">안기다 (be held, be hugged)</td><td lang="ko">안겼어요</td></tr>
                        <tr><td lang="ko">-기-</td><td lang="ko">끊다 (cut off)</td><td lang="ko">끊기다 (be cut off)</td><td lang="ko">끊겼어요</td></tr>
                        <tr><td lang="ko">-기-</td><td lang="ko">쫓다 (chase)</td><td lang="ko">쫓기다 (be chased)</td><td lang="ko">쫓겼어요</td></tr>
                    </tbody>
                </table>
            </div>
            <p>
                The thing it happens to is the subject, with <span lang="ko">이/가</span>. If you name who did it,
                use <span lang="ko">에게</span> or <span lang="ko">한테</span> for people and animals, and{' '}
                <span lang="ko">에</span> for things like wind or rain.
            </p>
            <Example
                words={[chip(W('도둑', 'thief'), P('이', 'subject')), chip(W('경찰', 'police'), P('에게', 'by (the doer, with a passive verb)')), chip(W('잡혔어요', 'was caught', '잡히다'))]}
                translation="The thief was caught by the police."
            />
            <Example
                words={[chip(W('모기', 'mosquito'), P('한테', 'by (the doer, spoken)')), chip(W('물렸어요', 'got bitten', '물리다'))]}
                translation="I got bitten by a mosquito."
                note="You do not need 제가. The person it happened to is clear from context."
            />
            <Example
                words={[chip(W('문', 'door'), P('이', 'subject')), chip(W('바람', 'wind'), P('에', 'by (a thing or force)')), chip(W('닫혔어요', 'was closed, shut', '닫히다'))]}
                translation="The door was blown shut by the wind."
            />
            <Example
                words={[chip(W('그', 'that')), chip(W('빵', 'bread'), P('은', 'topic')), chip(W('벌써', 'already')), chip(W('다', 'all')), chip(W('팔렸어요', 'was sold', '팔리다'))]}
                translation="That bread is already sold out."
            />
            <Example
                words={[chip(W('퇴근', 'leaving work')), chip(W('시간', 'time'), P('에는', 'at (time) + topic')), chip(W('길', 'road'), P('이', 'subject')), chip(W('많이', 'a lot')), chip(W('막혀요', 'is blocked, jammed', '막히다'))]}
                translation="Traffic is really bad at rush hour."
                note="Literally, the road gets blocked. 길이 막혀요 is how Koreans talk about traffic jams."
            />
            <Example
                words={[chip(W('통화하', 'talk on the phone', '통화하다'), P('다가', 'while ...ing, and then')), chip(W('전화', 'phone call'), P('가', 'subject')), chip(W('끊겼어요', 'got cut off', '끊기다'))]}
                translation="The call got cut off while we were talking."
            />
            <Example
                words={[chip(W('아기', 'baby'), P('가', 'subject')), chip(W('엄마', 'mom')), chip(W('품', 'arms, embrace'), P('에', 'in')), chip(W('안겨', 'held (안기다 + 어)', '안기다')), chip(W('있어요', 'is (in that state)', '있다'))]}
                translation="The baby is in her mom's arms."
            />
            <Tutor>
                Passive verbs often team up with <Link href="/grammar/a-itda-state">-아/어 있다</Link> to describe how
                something is right now: <span lang="ko">문이 닫혀 있어요</span> (the door is closed),{' '}
                <span lang="ko">책상 위에 편지가 놓여 있어요</span> (there is a letter on the desk).
            </Tutor>

            <h2 id="see-hear">2. 보이다 and 들리다: &ldquo;can see&rdquo; and &ldquo;can hear&rdquo;</h2>
            <p>
                These two are the passive verbs you will use most. <span lang="ko">보이다</span> means &ldquo;be
                visible&rdquo; and <span lang="ko">들리다</span> means &ldquo;be audible&rdquo;. English says
                &ldquo;I can see it&rdquo; or &ldquo;I can hear it&rdquo;, but Korean makes the sight or sound the
                subject.
            </p>
            <ul className={styles.list}>
                <li><strong>On purpose:</strong> <span lang="ko">영화를 봐요</span> (I watch a movie), <span lang="ko">음악을 들어요</span> (I listen to music)</li>
                <li><strong>It just reaches you:</strong> <span lang="ko">산이 보여요</span> (I can see a mountain), <span lang="ko">소리가 들려요</span> (I can hear a sound)</li>
            </ul>
            <Example
                words={[chip(W('여기', 'here'), P('서', 'from (short for 에서)')), chip(W('바다', 'sea'), P('가', 'subject')), chip(W('보여요', 'is visible, can be seen', '보이다'))]}
                translation="You can see the sea from here."
            />
            <Example
                words={[chip(W('밖', 'outside'), P('에서', 'from')), chip(W('음악', 'music')), chip(W('소리', 'sound'), P('가', 'subject')), chip(W('들려요', 'is heard, can be heard', '들리다'))]}
                translation="I can hear music outside."
            />
            <Example
                words={[chip(W('목소리', 'voice'), P('가', 'subject')), chip(W('잘', 'well')), chip(W('안', 'not')), chip(W('들려요', 'is heard, can be heard', '들리다'))]}
                translation="I can't hear you very well."
                note="A phone call classic. 잘 안 들어요 would mean someone does not listen, which is a very different complaint."
            />
            <Tutor>
                You will also meet <span lang="ko">보이다</span> in <span lang="ko">-아/어 보이다</span>, &ldquo;look
                (like)&rdquo;: <span lang="ko">피곤해 보여요</span> (you look tired). And{' '}
                <span lang="ko">보이다</span> has a second life as a causative verb, &ldquo;show&rdquo;:{' '}
                <span lang="ko">사진 좀 보여 주세요</span>. See{' '}
                <Link href="/learn/korean-causative-verbs-i-hi-ri-gi-u-chu">causative verbs</Link> for that one.
            </Tutor>

            <h2 id="ajida">3. -아/어지다 and -되다 for other verbs</h2>
            <p>
                Many verbs have no <span lang="ko">이/히/리/기</span> passive. Some of them use{' '}
                <span lang="ko">-아/어지다</span> instead: <span lang="ko">만들다 → 만들어지다</span> (be made),{' '}
                <span lang="ko">지우다 → 지워지다</span> (be erased), <span lang="ko">깨다 → 깨지다</span> (break),{' '}
                <span lang="ko">끄다 → 꺼지다</span> (go off, of a light). For <span lang="ko">하다</span> verbs,
                swap <span lang="ko">하다</span> for <span lang="ko">되다</span>:{' '}
                <span lang="ko">취소하다 → 취소되다</span> (be canceled), <span lang="ko">결정하다 → 결정되다</span>{' '}
                (be decided).
            </p>
            <Example
                words={[chip(W('한글', 'Hangul, the Korean alphabet'), P('은', 'topic')), chip(W('15세기', '15th century'), P('에', 'in (time)')), chip(W('만들어졌어요', 'was made, was created', '만들어지다'))]}
                translation="Hangul was created in the 15th century."
            />
            <Example
                words={[chip(W('실수', 'mistake'), P('로', 'by')), chip(W('파일', 'file'), P('이', 'subject')), chip(W('지워졌어요', 'got erased, deleted', '지워지다'))]}
                translation="The file got deleted by mistake."
            />
            <Example
                words={[chip(W('비행기', 'airplane, flight'), P('가', 'subject')), chip(W('취소됐어요', 'was canceled', '취소되다'))]}
                translation="The flight was canceled."
                note="취소됐어요 is short for 취소되었어요. Like 됐어요 in -게 됐어요, never write 됬어요."
            />
            <Tutor>
                Don&rsquo;t stack two passives. You will hear <span lang="ko">잊혀지다</span> and{' '}
                <span lang="ko">쓰여지다</span> a lot, but the standard forms are simply{' '}
                <span lang="ko">잊히다</span> and <span lang="ko">쓰이다</span>. And never invent a passive: verbs
                like <span lang="ko">주다, 사다, 만나다, 배우다</span> have no <span lang="ko">이/히/리/기</span> form.
            </Tutor>

            <h2 id="less-passive">4. When English is passive but Korean is not</h2>
            <p>
                Korean uses the passive much less than English. Very often, an English passive becomes a normal
                active sentence, or it becomes <Link href="/learn/korean-ge-doeda-end-up">-게 되다</Link>, which
                shows that something happened because of circumstances.
            </p>
            <ul className={styles.list}>
                <li><strong>&ldquo;The shop is closed on Mondays&rdquo;:</strong> <span lang="ko">그 가게는 월요일에 문을 닫아요</span> (active: the shop closes its doors)</li>
                <li><strong>&ldquo;English is spoken here&rdquo;:</strong> <span lang="ko">여기서는 영어를 써요</span> (active: people use English here)</li>
                <li><strong>&ldquo;I was told that...&rdquo;:</strong> <span lang="ko">...다고 들었어요</span> (active: I heard that...)</li>
                <li><strong>&ldquo;I was sent to Japan&rdquo;:</strong> <span lang="ko">일본에 가게 됐어요</span> (-게 되다: it turned out I am going)</li>
            </ul>
            <Example
                words={[chip(W('이', 'this')), chip(W('가게', 'shop'), P('는', 'topic')), chip(W('월요일', 'Monday'), P('에', 'on (time)')), chip(W('문', 'door'), P('을', 'object')), chip(W('닫아요', 'closes', '닫다'))]}
                translation="This shop is closed on Mondays."
                note="Not 문이 닫혀요. For a regular schedule, Korean says the shop closes its doors."
            />
            <Example
                words={[chip(W('회사', 'company')), chip(W('일', 'work'), P('로', 'because of, for')), chip(W('일본', 'Japan'), P('에', 'to')), chip(W('가', 'go', '가다'), P('게', '(with 되다: end up)')), chip(W('됐어요', 'it turned out', '되다'))]}
                translation="I'm being sent to Japan for work."
                note="English uses a passive (be sent). Korean uses -게 되다: the trip came from work, not from you."
            />
            <p>
                So when do you use a real passive? When the event matters and the doer does not, or is unknown:
                the bread sold out, the call got cut off, the file got deleted.
            </p>

            <TryIt placeholder="예: 창문이 바람에 열렸어요." />

            <h2 id="next">Keep going</h2>
            <p>
                Passive verbs like <span lang="ko">보이다</span> and <span lang="ko">들리다</span> show up all the
                time in songs. Open a song in <Link href="/lyrics">Hanbok Lyrics</Link> and tap a line to see every
                verb broken down. Next, flip the idea around with{' '}
                <Link href="/learn/korean-causative-verbs-i-hi-ri-gi-u-chu">causative verbs</Link> (make someone do
                something). For more on changes, see <Link href="/grammar/ajida-become">-아/어지다</Link> (become)
                and <Link href="/grammar/ge-doeda-end-up">-게 되다</Link>.
            </p>
        </>
    );
}
