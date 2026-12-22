import Example from '@/components/learn/Example';
import Tutor from '@/components/learn/Tutor';
import TryIt from '@/components/learn/TryIt';
import Link from 'next/link';
import { chip, W, P } from './parts';
import styles from '@/styles/pages/learn.module.scss';

export const meta = {
    slug: 'korean-a-eo-gajigo',
    language: 'ko',
    title: 'Korean -아/어 가지고: Spoken "And Then" and "Because"',
    shortTitle: 'And then, because (-아/어 가지고)',
    description: 'Learn -아/어 가지고, the spoken Korean ending for "and then" and "because". See how it compares to -아/어서, why you hear 갖고, and when not to use it.',
    level: 'Intermediate',
    topic: 'linking',
    minutes: 8,
    published: '2026-12-22',
    color: 'read',
    grammar: [
        { form: '-아/어 가지고', label: 'and then, having done; because (casual, spoken)' },
        { form: '-아/어 갖고', label: 'short spoken form of -아/어 가지고' },
        { form: '-아/어서', label: 'because; and then (neutral, also written)' },
    ],
};

export const faq = [
    {
        q: 'What does 아/어 가지고 mean in Korean?',
        a: '-아/어 가지고 has two uses in everyday speech. It can mean "and then, having done": 커피 사 가지고 갈게요 (I\'ll buy coffee and bring it). It can also mean "because": 너무 피곤해 가지고 일찍 잤어요 (I was so tired that I went to bed early).',
    },
    {
        q: 'Is 가지고 the same as 아서/어서?',
        a: 'Almost. Both mean "and then" and "because", and they follow the same rules: no past tense before them, and no commands after the "because" use. The difference is the style. -아/어 가지고 is casual and spoken, while -아/어서 works everywhere, including writing.',
    },
    {
        q: 'Why do Koreans say 갖고 or 가꼬?',
        a: '갖고 is the short form of 가지고, and it is very common in fast speech. Because of Korean sound rules, 갖고 is pronounced [갇꼬], which sounds like 가꼬. You may see 가꼬 or 가지구 in text messages, but the spelling is 가지고 or 갖고.',
    },
    {
        q: 'Can I use 가지고 in writing?',
        a: 'Avoid it in essays, work emails, reports and speeches. It sounds like casual talk. Use -아/어서 or -기 때문에 instead. In a chat with friends, or when telling a story out loud, it is completely natural.',
    },
];

export const quiz = [
    {
        prompt: 'Email to your professor: "I was sick, so I could not come to class."',
        choices: ['몸이 안 좋아 가지고 수업에 못 갔어요.', '몸이 안 좋아서 수업에 못 갔습니다.'],
        answer: 1,
        why: 'An email to a professor is formal writing, so use -아/어서. -아/어 가지고 is for casual speech.',
    },
    {
        prompt: '늦잠을 자다 (oversleep) + -아/어 가지고 = ?',
        hint: 'Overslept, so I was late.',
        choices: ['늦잠을 자 가지고 늦었어요.', '늦잠을 잤어 가지고 늦었어요.'],
        answer: 0,
        why: 'Just like -아/어서, the past tense never goes before -아/어 가지고. Put it on the last verb only: 늦었어요.',
    },
    {
        prompt: 'What does 가지고 mean in "빵 사 가지고 갈게"?',
        choices: ['and then (buy and bring)', 'because'],
        answer: 0,
        why: 'You buy bread and then go with it. This is the "and then, having done" use.',
    },
    {
        prompt: 'It is raining. Which sentence is correct?',
        choices: ['비가 와 가지고 우산 챙겨.', '비가 오니까 우산 챙겨.'],
        answer: 1,
        why: 'Like -아/어서, the "because" use of -아/어 가지고 can\'t be followed by a command. Use -(으)니까 before a command.',
    },
];

export function Body() {
    return (
        <>
            <section className={styles.answerBox}>
                <p className={styles.label}>The short answer</p>
                <p>
                    <span lang="ko">-아/어 가지고</span> is a spoken way to link two actions. It means &ldquo;and
                    then, having done&rdquo; (<span lang="ko">사 가지고 갈게요</span>, I&rsquo;ll buy it and bring
                    it) or &ldquo;because&rdquo; (<span lang="ko">피곤해 가지고</span>, because I was tired). It works
                    like <span lang="ko">-아/어서</span>, but it sounds casual. In fast speech it often shrinks to{' '}
                    <span lang="ko">갖고</span>, said like <span lang="ko">가꼬</span>.
                </p>
            </section>

            <p>
                Listen to Koreans chat and you will hear <span lang="ko">가지고</span> or{' '}
                <span lang="ko">갖고</span> in almost every story about what happened and why. It comes from{' '}
                <span lang="ko">가지다</span>, &ldquo;to have, to hold&rdquo;, and you will see why that matters in
                the first use.
            </p>

            <h2 id="forms">1. How to make it</h2>
            <p>
                Build it exactly like <Link href="/learn/korean-aseo-eoseo-because">-아서/어서</Link>, then replace{' '}
                <span lang="ko">서</span> with <span lang="ko">가지고</span>. Use <span lang="ko">아</span> after
                ㅏ or ㅗ, <span lang="ko">어</span> after other vowels, and <span lang="ko">해</span> for{' '}
                <span lang="ko">하다</span> verbs.
            </p>
            <div className={styles.tableWrap}>
                <table className={styles.table}>
                    <thead>
                        <tr><th>Dictionary form</th><th>-아/어서</th><th>-아/어 가지고</th><th>Spoken short form</th></tr>
                    </thead>
                    <tbody>
                        <tr><td lang="ko">사다 (buy)</td><td lang="ko">사서</td><td lang="ko">사 가지고</td><td lang="ko">사 갖고</td></tr>
                        <tr><td lang="ko">만들다 (make)</td><td lang="ko">만들어서</td><td lang="ko">만들어 가지고</td><td lang="ko">만들어 갖고</td></tr>
                        <tr><td lang="ko">바쁘다 (busy)</td><td lang="ko">바빠서</td><td lang="ko">바빠 가지고</td><td lang="ko">바빠 갖고</td></tr>
                        <tr><td lang="ko">춥다 (cold)</td><td lang="ko">추워서</td><td lang="ko">추워 가지고</td><td lang="ko">추워 갖고</td></tr>
                        <tr><td lang="ko">피곤하다 (tired)</td><td lang="ko">피곤해서</td><td lang="ko">피곤해 가지고</td><td lang="ko">피곤해 갖고</td></tr>
                    </tbody>
                </table>
            </div>
            <Tutor>
                Same two rules as <span lang="ko">-아/어서</span>. No past tense before it:{' '}
                <span lang="ko">늦잠을 자 가지고</span>, never <span lang="ko">잤어 가지고</span>. And when it means
                &ldquo;because&rdquo;, don&rsquo;t follow it with a command or &ldquo;let&rsquo;s&rdquo;. Use{' '}
                <Link href="/learn/korean-eunikka-because">-(으)니까</Link> for that.
            </Tutor>

            <h2 id="and-then">2. &ldquo;And then&rdquo;: do something, then use it</h2>
            <p>
                The first use keeps the old meaning of <span lang="ko">가지다</span>, &ldquo;have&rdquo;. You do
                something, and then you go on with the result in hand: buy it and bring it, make it and take it,
                save money and spend it. <span lang="ko">-아/어서</span> works here too, but{' '}
                <span lang="ko">가지고</span> sounds more like everyday talk.
            </p>
            <Example
                words={[chip(W('커피', 'coffee')), chip(W('사', 'buy (사다 + 아)', '사다')), chip(W('가지고', 'and then (having it)', '가지다')), chip(W('갈게요', 'I will go', '가다'))]}
                translation="I'll grab some coffee and bring it over."
            />
            <Example
                words={[chip(W('친구', 'friend'), P('가', 'subject')), chip(W('김밥', 'gimbap'), P('을', 'object')), chip(W('싸', 'pack (food) (싸다 + 아)', '싸다')), chip(W('가지고', 'and then (having it)', '가지다')), chip(W('왔어요', 'came', '오다'))]}
                translation="My friend packed some gimbap and brought it."
            />
            <Example
                words={[chip(W('돈', 'money'), P('을', 'object')), chip(W('모아', 'save up (모으다 + 아)', '모으다')), chip(W('가지고', 'and then (having it)', '가지다')), chip(W('내년', 'next year'), P('에', 'in (time)')), chip(W('여행', 'trip'), P('을', 'object')), chip(W('갈', 'go', '가다')), chip(P('거예요', 'will, going to (polite)'))]}
                translation="I'm going to save up money and travel next year."
            />

            <h2 id="because">3. &ldquo;Because&rdquo; in casual speech</h2>
            <p>
                The second use is a reason, just like <span lang="ko">-아/어서</span>. It is very common when you
                explain why something happened, often with a bit of emotion: you were so tired, so hungry, the
                traffic was so bad.
            </p>
            <Example
                words={[chip(W('너무', 'too, so')), chip(W('피곤해', 'tired (하다 becomes 해)', '피곤하다')), chip(W('가지고', 'because (casual)', '가지다')), chip(W('일찍', 'early')), chip(W('잤어요', 'slept', '자다'))]}
                translation="I was so tired that I went to bed early."
            />
            <Example
                words={[chip(W('길', 'road'), P('이', 'subject')), chip(W('막혀', 'be jammed (막히다 + 어)', '막히다')), chip(W('가지고', 'because (casual)', '가지다')), chip(W('좀', 'a little')), chip(W('늦었어요', 'was late', '늦다'))]}
                translation="The traffic was bad, so I was a little late."
            />
            <Example
                words={[chip(W('배고파', 'hungry (배고프다 + 아)', '배고프다')), chip(W('갖고', 'because (short for 가지고)', '가지다')), chip(W('라면', 'ramyeon')), chip(W('끓여', 'cook, boil (끓이다 + 어)', '끓이다')), chip(W('먹었어', 'ate (casual)', '먹다'))]}
                translation="I was hungry, so I made some ramyeon."
                note="Casual speech to a friend. 갖고 is said like 가꼬."
            />
            <Example
                words={[chip(W('핸드폰', 'cell phone'), P('을', 'object')), chip(W('집', 'home'), P('에', 'at')), chip(W('두고', 'leave (behind) and', '두다')), chip(W('와', 'come (오다 + 아)', '오다')), chip(W('가지고', 'because (casual)', '가지다')), chip(W('연락', 'contact'), P('을', 'object')), chip(W('못', 'cannot')), chip(W('했어요', 'did', '하다'))]}
                translation="I left my phone at home, so I couldn't get in touch."
            />

            <h2 id="aseo">4. -아/어 가지고 vs -아/어서</h2>
            <p>
                The meaning is nearly the same. The real difference is where you can use it.
            </p>
            <ul className={styles.list}>
                <li><strong>-아/어서:</strong> neutral. Fine in speech, messages, emails, essays and the news.</li>
                <li><strong>-아/어 가지고:</strong> spoken and casual. Great for chatting and telling stories. Out of place in formal writing.</li>
            </ul>
            <Example
                words={[chip(W('비', 'rain'), P('가', 'subject')), chip(W('많이', 'a lot')), chip(W('와', 'come (오다 + 아)', '오다'), P('서', 'because')), chip(W('행사', 'event'), P('가', 'subject')), chip(W('취소되었습니다', 'was canceled (formal)', '취소되다'))]}
                translation="Because of heavy rain, the event has been canceled."
                note="A written notice. Here 와 가지고 would sound far too casual."
            />
            <Tutor>
                Two look-alikes are not this grammar. <span lang="ko">우산 가지고 가세요</span> (take an umbrella)
                is just the verb <span lang="ko">가지다</span>, &ldquo;have, hold&rdquo;. And after a noun,{' '}
                <span lang="ko">가지고</span> can mean &ldquo;about&rdquo; or &ldquo;over&rdquo;:{' '}
                <span lang="ko">그런 일 가지고 싸우지 마</span> (don&rsquo;t fight over something like that).
            </Tutor>

            <TryIt placeholder="예: 시간이 없어 가지고 아침을 못 먹었어요." />

            <h2 id="next">Keep going</h2>
            <p>
                You will hear <span lang="ko">갖고</span> all the time in interviews and variety shows. To practice
                hearing linking endings in context, open a song in <Link href="/lyrics">Hanbok Lyrics</Link> and tap
                a line to see every ending explained. For the neutral form, read{' '}
                <Link href="/learn/korean-aseo-eoseo-because">-아서/어서</Link>. For other ways to give a reason,
                see <Link href="/learn/korean-eunikka-because">-(으)니까</Link>,{' '}
                <Link href="/grammar/gi-ttaemune-because">-기 때문에</Link> and{' '}
                <Link href="/grammar/neurago-because-busy">-느라고</Link>.
            </p>
        </>
    );
}
