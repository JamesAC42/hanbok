import Example from '@/components/learn/Example';
import Tutor from '@/components/learn/Tutor';
import TryIt from '@/components/learn/TryIt';
import Link from 'next/link';
import { chip, W, P } from './parts';
import styles from '@/styles/pages/learn.module.scss';

export const meta = {
    slug: 'korean-janhayo-vs-geodeunyo',
    language: 'ko',
    title: 'Korean -잖아요 vs -거든요: "You Know" vs "You See"',
    shortTitle: '-잖아요 vs -거든요',
    description: 'Learn when to use -잖아요 (you know, as we both know) and -거든요 (you see, here is why) in spoken Korean, and how to avoid sounding pushy.',
    level: 'Intermediate',
    topic: 'politeness',
    minutes: 8,
    published: '2026-12-23',
    color: 'read',
    grammar: [
        { form: '-잖아요', label: 'you know, as you know (information we share)' },
        { form: '-거든요', label: 'you see, it\'s because (information that is new to you)' },
    ],
};

export const faq = [
    {
        q: 'What is the difference between 잖아요 and 거든요?',
        a: 'Both give a reason or background, but for different listeners. -잖아요 is for something the listener already knows or should know: 제가 매운 거 못 먹잖아요 (you know I can\'t eat spicy food). -거든요 is for something the listener did not know yet: 제가 매운 거 못 먹거든요 (I can\'t eat spicy food, you see).',
    },
    {
        q: 'Is 잖아요 rude?',
        a: 'Not by itself. Friends use it all the time. But because it means "you already know this", it can sound like "why did you forget?" Be careful when you correct someone above you, like a boss or a teacher. A plain 회의가 세 시예요 is safer than 회의가 세 시잖아요.',
    },
    {
        q: 'How do you pronounce 잖아요?',
        a: 'The ㅎ is silent and the ㄴ moves over, so it sounds like [자나요]. In casual speech it is 잖아 [자나]. People sometimes type 자나 in chats, but the spelling is 잖아.',
    },
    {
        q: 'What is the difference between 거든요 and 아서/어서?',
        a: '-아서/어서 links the reason and the result in one sentence. -거든요 ends the sentence, so you can give the reason after you say what happened, or before you go on with a story: 제가 다음 주에 이사하거든요. 그래서 요즘 바빠요.',
    },
];

export const quiz = [
    {
        prompt: 'Your friend ordered you a burger, but they know you don\'t eat meat. "You know I don\'t eat meat!" 저 고기 안 먹___!',
        choices: ['잖아요', '거든요'],
        answer: 0,
        why: 'Your friend already knows this and forgot, so use -잖아요.',
    },
    {
        prompt: 'A new coworker asks why you look tired. "I\'m in the middle of moving, you see." 요즘 이사하는 중이___.',
        choices: ['잖아요', '거든요'],
        answer: 1,
        why: 'Your coworker did not know this. It is new information, so use -거든요.',
    },
    {
        prompt: '바쁘다 (busy), past tense + -잖아요 = ?',
        choices: ['바빴잖아요', '바쁘었잖아요'],
        answer: 0,
        why: 'The 으 in 바쁘- drops before 아: 바빠요, 바빴어요. Then add 잖아요: 바빴잖아요.',
    },
    {
        prompt: 'You start telling a story. "So last week I went to a new cafe. But..." 지난주에 새로 생긴 카페에 ___. 근데...',
        choices: ['갔잖아요', '갔거든요'],
        answer: 1,
        why: '-거든요 sets up the background of a story the listener has not heard yet. 갔잖아요 would mean they already know you went.',
    },
];

export function Body() {
    return (
        <>
            <section className={styles.answerBox}>
                <p className={styles.label}>The short answer</p>
                <p>
                    Use <span lang="ko">-잖아요</span> when the listener already knows the fact, or should:
                    &ldquo;you know&rdquo;, &ldquo;come on&rdquo; (<span lang="ko">어제 말했잖아요</span>, I told you
                    yesterday). Use <span lang="ko">-거든요</span> when you tell them something new to explain
                    yourself: &ldquo;you see&rdquo;, &ldquo;the thing is&rdquo; (<span lang="ko">오늘 제
                    생일이거든요</span>, it&rsquo;s my birthday today, you see).
                </p>
            </section>

            <p>
                Both endings are polite with <span lang="ko">요</span>, and both are spoken Korean. You hear them in
                every conversation and every K-drama, but you almost never see them in formal writing. The only
                question is who knows the information: both of you, or just you.
            </p>

            <h2 id="forms">1. How to make them</h2>
            <p>
                Both attach straight to the stem, with no vowel rules. For the past, add them after{' '}
                <span lang="ko">-았/었-</span>. After a noun, use <span lang="ko">이</span> after a consonant; after a
                vowel, <span lang="ko">이</span> drops in speech.
            </p>
            <div className={styles.tableWrap}>
                <table className={styles.table}>
                    <thead>
                        <tr><th>Dictionary form</th><th>-잖아요</th><th>-거든요</th><th>Past</th></tr>
                    </thead>
                    <tbody>
                        <tr><td lang="ko">가다 (go)</td><td lang="ko">가잖아요</td><td lang="ko">가거든요</td><td lang="ko">갔잖아요 / 갔거든요</td></tr>
                        <tr><td lang="ko">먹다 (eat)</td><td lang="ko">먹잖아요</td><td lang="ko">먹거든요</td><td lang="ko">먹었잖아요 / 먹었거든요</td></tr>
                        <tr><td lang="ko">바쁘다 (busy)</td><td lang="ko">바쁘잖아요</td><td lang="ko">바쁘거든요</td><td lang="ko">바빴잖아요 / 바빴거든요</td></tr>
                        <tr><td lang="ko">학생이다 (be a student)</td><td lang="ko">학생이잖아요</td><td lang="ko">학생이거든요</td><td lang="ko">학생이었잖아요 / 학생이었거든요</td></tr>
                        <tr><td lang="ko">친구이다 (be a friend)</td><td lang="ko">친구잖아요</td><td lang="ko">친구거든요</td><td lang="ko">친구였잖아요 / 친구였거든요</td></tr>
                    </tbody>
                </table>
            </div>
            <p>
                Drop <span lang="ko">요</span> for friends: <span lang="ko">-잖아</span>,{' '}
                <span lang="ko">-거든</span>. <span lang="ko">잖아요</span> sounds like [자나요].
            </p>

            <h2 id="janha">2. -잖아요: &ldquo;you know&rdquo;</h2>
            <p>
                Use <span lang="ko">-잖아요</span> to point to something the listener knows already. It can
                remind them gently, give an obvious reason, or, with a sharper tone, complain that they forgot.
            </p>
            <Example
                words={[chip(W('제', 'I (humble, before 가)', '저'), P('가', 'subject')), chip(W('매운', 'spicy', '맵다')), chip(W('거', 'thing')), chip(W('못', 'cannot')), chip(W('먹', 'eat', '먹다'), P('잖아요', 'you know (you already know this)'))]}
                translation="You know I can't eat spicy food."
            />
            <Example
                words={[chip(W('어제', 'yesterday')), chip(W('말했', 'said, told', '말하다'), P('잖아요', 'you know (you should remember)'))]}
                translation="I told you yesterday."
                note="Said with a flat tone, this is a small complaint: why don't you remember?"
            />
            <Example
                words={[chip(W('주말', 'weekend'), P('이잖아요', 'is, you know (이다 + 잖아요)'))]}
                translation="It's the weekend, you know."
                note="An answer to 왜 이렇게 사람이 많아요? (Why is it so crowded?) The reason is obvious to both of you."
            />
            <Example
                words={[chip(W('저기', 'um, hey (getting attention)')), chip(W('있', 'there is', '있다'), P('잖아요', 'you know')), chip(W('부탁', 'favor'), P('이', 'subject')), chip(W('하나', 'one')), chip(W('있어요', 'there is', '있다'))]}
                translation="Um, you know what, I have a favor to ask."
                note={`저기 있잖아요 is a set opener before you bring something up, like "hey, so..."`}
            />

            <h2 id="geodeun">3. -거든요: &ldquo;you see&rdquo;</h2>
            <p>
                Use <span lang="ko">-거든요</span> to give a reason or background the listener didn&rsquo;t know.
                It often answers &ldquo;why?&rdquo;, and it is also how Koreans set up a story before they get to
                the main point, usually followed by <span lang="ko">근데</span> or <span lang="ko">그래서</span>.
            </p>
            <Example
                words={[chip(W('일기예보', 'weather forecast'), P('에서', 'in, from')), chip(W('오후', 'afternoon'), P('에', 'in (time)')), chip(W('비', 'rain'), P('가', 'subject')), chip(W('온다고', 'that it will come (quoting)', '오다')), chip(W('했', 'said', '하다'), P('거든요', 'you see (new information)'))]}
                translation="The forecast said it would rain this afternoon, you see."
                note="An answer to 왜 우산 가져왔어요? (Why did you bring an umbrella?)"
            />
            <Example
                words={[chip(W('제', 'my (humble)', '저')), chip(W('동생', 'younger sibling'), P('이', 'subject')), chip(W('다음', 'next')), chip(W('달', 'month'), P('에', 'in (time)')), chip(W('결혼하', 'get married', '결혼하다'), P('거든요', 'you see (new information)'))]}
                translation="My younger sibling is getting married next month, you see."
            />
            <Example
                words={[chip(W('어제', 'yesterday')), chip(W('친구', 'friend'), P('랑', 'with')), chip(W('한강', 'the Han River'), P('에', 'to')), chip(W('갔', 'went', '가다'), P('거든요', 'so, you see (setting up a story)')), chip(W('근데', 'but')), chip(W('갑자기', 'suddenly')), chip(W('비', 'rain'), P('가', 'subject')), chip(W('오', 'come, fall', '오다'), P('는 거예요', 'and it was like (telling a story)'))]}
                translation="So yesterday I went to the Han River with a friend. But then it suddenly started raining."
            />
            <Example
                words={[chip(W('나', 'I (casual)')), chip(W('그', 'that')), chip(W('정도', 'level, that much'), P('는', 'topic')), chip(W('알', 'know', '알다'), P('거든', 'you know (casual, a bit sharp)'))]}
                translation="I know that much, okay?"
                note={`Casual 거든 can sound snappy, like "excuse me, I know". Use it only with close friends, and only when you mean it.`}
            />
            <Tutor>
                Don&rsquo;t confuse the ending <span lang="ko">-거든요</span> with the linking{' '}
                <span lang="ko">-거든</span> in the middle of a sentence, which means &ldquo;if, once&rdquo;:{' '}
                <span lang="ko">도착하거든 연락 주세요</span> (contact me once you arrive). That one sounds a bit
                formal or old-fashioned, and today most people say <span lang="ko">도착하면</span>.
            </Tutor>

            <h2 id="compare">4. Side by side</h2>
            <p>
                Same fact, two endings. The only thing that changes is what you assume the listener knows.
            </p>
            <div className={styles.tableWrap}>
                <table className={styles.table}>
                    <thead>
                        <tr><th>-잖아요 (you already know)</th><th>-거든요 (let me tell you)</th></tr>
                    </thead>
                    <tbody>
                        <tr><td><span lang="ko">내일 쉬는 날이잖아요.</span><br />Tomorrow is a day off, remember?</td><td><span lang="ko">내일 쉬는 날이거든요.</span><br />Tomorrow is a day off for me, you see.</td></tr>
                        <tr><td><span lang="ko">제가 고양이를 키우잖아요.</span><br />You know I have a cat.</td><td><span lang="ko">제가 고양이를 키우거든요.</span><br />I have a cat, you see.</td></tr>
                        <tr><td><span lang="ko">아까 많이 먹었잖아요.</span><br />You saw me eat a lot earlier.</td><td><span lang="ko">아까 많이 먹었거든요.</span><br />I ate a lot earlier, that&rsquo;s why.</td></tr>
                    </tbody>
                </table>
            </div>

            <h2 id="mistakes">Common mistakes</h2>
            <ul className={styles.list}>
                <li><strong>Using -잖아요 with someone you just met.</strong> <span lang="ko">제가 한국에서 3년 살았잖아요</span> sounds like they should already know your life story. Say <span lang="ko">살았거든요</span>.</li>
                <li><strong>Correcting your boss with -잖아요.</strong> <span lang="ko">회의는 세 시잖아요</span> can sound like &ldquo;don&rsquo;t you remember?&rdquo; Try <span lang="ko">회의는 세 시예요</span> or <span lang="ko">세 시 아니에요?</span></li>
                <li><strong>Forgetting the past tense.</strong> For something that already happened, it is <span lang="ko">말했잖아요</span>, not <span lang="ko">말하잖아요</span>.</li>
                <li><strong>Writing them in formal texts.</strong> In an essay or a work report, use <span lang="ko">-기 때문이다</span> or <span lang="ko">-아서/어서</span> instead.</li>
            </ul>

            <TryIt placeholder="예: 오늘은 일찍 가야 돼요. 약속이 있거든요." />

            <h2 id="next">Keep going</h2>
            <p>
                K-drama arguments are full of <span lang="ko">-잖아</span>, and confessions often start with{' '}
                <span lang="ko">-거든</span>. Open a song in <Link href="/lyrics">Hanbok Lyrics</Link> and tap a
                line to see every ending explained. For more detail, see{' '}
                <Link href="/grammar/janha-you-know">-잖아(요)</Link> and{' '}
                <Link href="/grammar/geodeun-you-see">-거든(요)</Link>. For two more endings that set the mood, read{' '}
                <Link href="/learn/korean-neyo-vs-jiyo">-네요 vs -지요</Link>.
            </p>
        </>
    );
}
