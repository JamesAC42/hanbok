import Example from '@/components/learn/Example';
import Tutor from '@/components/learn/Tutor';
import TryIt from '@/components/learn/TryIt';
import Link from 'next/link';
import { chip, W, P } from './parts';
import styles from '@/styles/pages/learn.module.scss';

export const meta = {
    slug: 'korean-guessing-geot-gatda-na-boda',
    language: 'ko',
    title: 'Korean -는 것 같다 vs -나 보다: "I Think" and "It Seems"',
    shortTitle: 'Guessing: -것 같다, -나 보다, -겠다',
    description: 'Learn to guess in Korean: -는/(으)ㄴ/(으)ㄹ 것 같다 for "I think" and "it seems", -나 보다 for guesses from evidence, and -겠다 for quick reactions.',
    level: 'Intermediate',
    topic: 'expressing',
    minutes: 10,
    published: '2026-12-22',
    color: 'und',
    grammar: [
        { form: '-는 것 같다', label: 'I think, it seems (verbs, now)' },
        { form: '-(으)ㄴ 것 같다', label: 'it seems (adjectives now; verbs in the past)' },
        { form: '-(으)ㄹ 것 같다', label: 'I think it will, it looks like it will' },
        { form: '-나 보다', label: 'it seems, must be (from what I see; verbs, past)' },
        { form: '-(으)ㄴ가 보다', label: 'it seems, must be (adjectives, nouns)' },
        { form: '-겠다', label: 'must be, looks (a guess on the spot)' },
    ],
};

export const faq = [
    {
        q: 'What does 것 같아요 mean?',
        a: '것 같아요 means "I think" or "it seems". 비가 오는 것 같아요 is "I think it is raining". Koreans also use it to soften an opinion: 이게 더 좋은 것 같아요 (I think this one is better). In speech it often sounds like 거 같아요.',
    },
    {
        q: 'What is the difference between 것 같다 and 나 보다?',
        a: '것 같다 is a general "I think", and you can use it about anything, including yourself. -나 보다 is a conclusion from something you see or hear: 사람이 많네요. 맛있나 봐요 (Lots of people. It must be good). You do not normally use -나 보다 for your own feelings.',
    },
    {
        q: 'What is the difference between 은 것 같다 and 을 것 같다?',
        a: 'With a verb, -(으)ㄴ 것 같다 is about the past (간 것 같아요, I think he left) and -(으)ㄹ 것 같다 is about the future (갈 것 같아요, I think he will go). With an adjective, 추운 것 같아요 is about now, and 추울 것 같아요 is a guess about later.',
    },
    {
        q: 'What does 맛있겠다 mean?',
        a: '맛있겠다 means "that looks delicious!". The -겠- here is a guess made on the spot, from what you see right now. It is a typical reaction when someone shows you food. The polite version is 맛있겠어요.',
    },
];

export const quiz = [
    {
        prompt: 'Dark clouds outside. "I think it will rain." = 비가 ___ 것 같아요.',
        choices: ['오는', '올'],
        answer: 1,
        why: 'For something that has not happened yet, use (으)ㄹ: 올 것 같아요. 오는 것 같아요 means it is raining now.',
    },
    {
        prompt: 'You feel hungry. How do you say it softly?',
        choices: ['배고픈 것 같아요.', '배고픈가 봐요.'],
        answer: 0,
        why: '-(으)ㄴ가 보다 is for guessing about other people or things from evidence. For your own feelings, use 것 같다.',
    },
    {
        prompt: '바쁘다 (busy) + -(으)ㄴ가 보다 = ?',
        hint: 'It is an adjective.',
        choices: ['바쁜가 봐요', '바쁘는가 봐요'],
        answer: 0,
        why: 'Adjectives take (으)ㄴ가 보다. 바쁘 ends in a vowel, so ㄴ joins it: 바쁜가 봐요.',
    },
    {
        prompt: 'A friend shows you a photo of a cake. Your quick reaction?',
        choices: ['와, 맛있겠다!', '와, 맛있나 보다!'],
        answer: 0,
        why: '-겠다 is an instant reaction to what is in front of you. -나 보다 sounds like you are working something out, not reacting.',
    },
];

export function Body() {
    return (
        <>
            <section className={styles.answerBox}>
                <p className={styles.label}>The short answer</p>
                <p>
                    Use <span lang="ko">-는 것 같다</span> for &ldquo;I think&rdquo; about now,{' '}
                    <span lang="ko">-(으)ㄴ 것 같다</span> for the past (or adjectives now), and{' '}
                    <span lang="ko">-(으)ㄹ 것 같다</span> for the future. Use <span lang="ko">-나 보다</span> when
                    you draw a conclusion from something you see, and <span lang="ko">-겠다</span> for a quick
                    reaction like <span lang="ko">맛있겠다!</span>
                </p>
            </section>

            <p>
                Koreans rarely state an opinion flat out. They hedge, guess and soften, and these endings are how
                they do it. You will hear <span lang="ko">것 같아요</span> in almost every conversation. The trick
                is choosing the right modifier in front of <span lang="ko">것</span>, and knowing when a different
                ending fits better.
            </p>

            <h2 id="geot-gatda">1. -는 것 같다: now, past and future</h2>
            <p>
                <span lang="ko">것 같다</span> literally means &ldquo;it is like the thing that...&rdquo;. The
                modifier in front sets the time. If you have read the guide to{' '}
                <Link href="/learn/korean-noun-modifiers">noun modifiers</Link>, these are the same endings.
            </p>
            <div className={styles.tableWrap}>
                <table className={styles.table}>
                    <thead>
                        <tr><th>Dictionary form</th><th>Now</th><th>Past</th><th>Future, guess</th></tr>
                    </thead>
                    <tbody>
                        <tr><td lang="ko">가다 (go)</td><td lang="ko">가는 것 같다</td><td lang="ko">간 것 같다</td><td lang="ko">갈 것 같다</td></tr>
                        <tr><td lang="ko">먹다 (eat)</td><td lang="ko">먹는 것 같다</td><td lang="ko">먹은 것 같다</td><td lang="ko">먹을 것 같다</td></tr>
                        <tr><td lang="ko">만들다 (make)</td><td lang="ko">만드는 것 같다</td><td lang="ko">만든 것 같다</td><td lang="ko">만들 것 같다</td></tr>
                        <tr><td lang="ko">맛있다 (tasty)</td><td lang="ko">맛있는 것 같다</td><td lang="ko">맛있었던 것 같다</td><td lang="ko">맛있을 것 같다</td></tr>
                        <tr><td lang="ko">바쁘다 (busy)</td><td lang="ko">바쁜 것 같다</td><td lang="ko">바빴던 것 같다</td><td lang="ko">바쁠 것 같다</td></tr>
                        <tr><td lang="ko">춥다 (cold)</td><td lang="ko">추운 것 같다</td><td lang="ko">추웠던 것 같다</td><td lang="ko">추울 것 같다</td></tr>
                        <tr><td lang="ko">학생이다 (be a student)</td><td lang="ko">학생인 것 같다</td><td lang="ko">학생이었던 것 같다</td><td lang="ko">학생일 것 같다</td></tr>
                    </tbody>
                </table>
            </div>
            <p>
                Verbs use <span lang="ko">-(으)ㄴ</span> for the past. Adjectives already use{' '}
                <span lang="ko">-(으)ㄴ</span> for the present, so their past is <span lang="ko">-았/었던</span>.
            </p>
            <Example
                words={[chip(W('밖', 'outside'), P('에', 'at, in')), chip(W('비', 'rain'), P('가', 'subject')), chip(W('오는', 'falling (modifier -는, now)', '오다')), chip(W('것', 'thing (part of "it seems")')), chip(W('같아요', 'seems, is like', '같다'))]}
                translation="I think it's raining outside."
            />
            <Example
                words={[chip(W('민수', 'Minsu (a name)')), chip(W('씨', 'Mr./Ms. (polite, after a name)'), P('가', 'subject')), chip(W('벌써', 'already')), chip(W('집', 'home'), P('에', 'to')), chip(W('간', 'went (modifier -(으)ㄴ, past)', '가다')), chip(W('것', 'thing (part of "it seems")')), chip(W('같아요', 'seems, is like', '같다'))]}
                translation="I think Minsu has already gone home."
            />
            <Example
                words={[chip(W('내일', 'tomorrow'), P('은', 'topic, contrast')), chip(W('추울', 'will be cold (modifier -(으)ㄹ, guess)', '춥다')), chip(W('것', 'thing (part of "it seems")')), chip(W('같아요', 'seems, is like', '같다'))]}
                translation="I think it'll be cold tomorrow."
            />

            <h2 id="soften">2. Softening your opinion</h2>
            <p>
                Koreans use <span lang="ko">것 같다</span> even when they are sure, just to sound less direct. It
                turns &ldquo;this is expensive&rdquo; into &ldquo;this seems a bit expensive&rdquo;. You can even
                use it about your own feelings: <span lang="ko">배고픈 것 같아요</span> (I think I&rsquo;m hungry).
            </p>
            <Example
                words={[chip(W('이', 'this')), chip(W('색', 'color'), P('이', 'subject')), chip(W('더', 'more')), chip(W('잘', 'well')), chip(W('어울리는', 'suits (modifier -는, now)', '어울리다')), chip(W('것', 'thing (part of "it seems")')), chip(W('같아요', 'seems, is like', '같다'))]}
                translation="I think this color suits you better."
            />
            <Example
                words={[chip(W('이건', 'this (thing), short for 이것은')), chip(W('좀', 'a bit')), chip(W('비싼', 'expensive (modifier -(으)ㄴ, adjective now)', '비싸다')), chip(W('것', 'thing (part of "it seems")')), chip(W('같아요', 'seems, is like', '같다'))]}
                translation="This seems a bit expensive."
                note="A polite way to say 'too expensive' in a shop, without sounding rude."
            />
            <Tutor>
                In real speech, <span lang="ko">것 같아요</span> usually comes out as <span lang="ko">거 같아요</span>.
                Don&rsquo;t worry if you hear it that way. Just write it as <span lang="ko">것</span>!
            </Tutor>

            <h2 id="na-boda">3. -나 보다: a conclusion from what you see</h2>
            <p>
                <span lang="ko">-나 보다</span> means &ldquo;it seems&rdquo; or &ldquo;must be&rdquo;, but only when
                you are reading clues: a long line, wet roads, a friend who keeps yawning. You normally don&rsquo;t
                use it about yourself, unless you realize something after the fact (<span lang="ko">제가 많이 피곤했나 봐요</span>,
                I must have been really tired).
            </p>
            <ul className={styles.list}>
                <li><strong>Action verbs, 있다, 없다, any past:</strong> stem + <span lang="ko">나 보다</span> (<span lang="ko">가나 봐요, 맛있나 봐요, 왔나 봐요</span>)</li>
                <li><strong>Adjectives:</strong> stem + <span lang="ko">(으)ㄴ가 보다</span> (<span lang="ko">바쁜가 봐요, 좋은가 봐요</span>)</li>
                <li><strong>Nouns:</strong> noun + <span lang="ko">인가 보다</span> (<span lang="ko">학생인가 봐요</span>)</li>
            </ul>
            <Example
                words={[chip(W('밤', 'night'), P('에', 'at (time)')), chip(W('비', 'rain'), P('가', 'subject')), chip(W('왔', 'came, fell', '오다'), P('나', '(guess from evidence)')), chip(W('봐요', 'it seems', '보다'))]}
                translation="It must have rained during the night."
                note="You see that the road is wet in the morning, so you draw a conclusion."
            />
            <Example
                words={[chip(W('민수', 'Minsu (a name)')), chip(W('씨', 'Mr./Ms. (polite, after a name)'), P('가', 'subject')), chip(W('요즘', 'these days')), chip(W('많이', 'a lot, very')), chip(W('바쁜', 'busy', '바쁘다'), P('가', '(guess from evidence, after an adjective: (으)ㄴ가)')), chip(W('봐요', 'it seems', '보다'))]}
                translation="Minsu must be really busy these days."
                note="He hasn't answered your messages for a week."
            />
            <Example
                words={[chip(W('저', 'that (over there)')), chip(W('식당', 'restaurant'), P('이', 'subject')), chip(W('맛있', 'tasty', '맛있다'), P('나', '(guess from evidence, after 있다)')), chip(W('봐요', 'it seems', '보다'))]}
                translation="That restaurant must be good."
                note="There is a long line outside, but you have never eaten there."
            />

            <h2 id="get">4. -겠다: a guess on the spot</h2>
            <p>
                When you react right away to what you see or hear, use <span lang="ko">-겠-</span>. It is the
                &ldquo;oh, that must be...&rdquo; of Korean. For the past, add it after{' '}
                <span lang="ko">았/었</span>: <span lang="ko">힘들었겠어요</span> (that must have been hard).
            </p>
            <Example
                words={[chip(W('와', 'wow')), chip(W('맛있', 'tasty', '맛있다'), P('겠다', 'must be, looks (guess on the spot, casual)'))]}
                translation="Wow, that looks delicious!"
            />
            <Example
                words={[chip(W('하루', 'one day')), chip(W('종일', 'all day long')), chip(W('일해서', 'because (you) worked', '일하다')), chip(W('피곤하', 'tired', '피곤하다'), P('시겠어요', 'you must be (honorific 시 + guess 겠)'))]}
                translation="You worked all day, you must be tired."
            />
            <Tutor>
                Three ways to talk about food: <span lang="ko">맛있겠다!</span> (looks good, reacting to a photo),{' '}
                <span lang="ko">맛있을 것 같아요</span> (I think it will be good), and{' '}
                <span lang="ko">맛있나 봐요</span> (it must be good, judging by the crowd).
            </Tutor>

            <TryIt placeholder="예: 오늘은 길이 많이 막힐 것 같아요." />

            <h2 id="next">Keep going</h2>
            <p>
                Song lyrics are full of guesses like <span lang="ko">것 같아</span> (I think) and{' '}
                <span lang="ko">-나 봐</span> (it seems). Open a song in <Link href="/lyrics">Hanbok Lyrics</Link> and
                tap a line to see every ending explained.
                For more detail, see <Link href="/grammar/neun-geot-gatda-i-think">-는 것 같다</Link>,{' '}
                <Link href="/grammar/eul-geot-gatda-it-seems">-(으)ㄹ 것 같다</Link>,{' '}
                <Link href="/grammar/na-boda-seems">-나 보다</Link> and{' '}
                <Link href="/grammar/get-guess-intention">-겠-</Link>. The future guide,{' '}
                <Link href="/learn/korean-future-tense-eul-geoyeyo">-(으)ㄹ 거예요</Link>, covers another way to make
                a guess.
            </p>
        </>
    );
}
