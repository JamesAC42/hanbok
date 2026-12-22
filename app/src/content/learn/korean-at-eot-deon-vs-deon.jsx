import Example from '@/components/learn/Example';
import Tutor from '@/components/learn/Tutor';
import TryIt from '@/components/learn/TryIt';
import Link from 'next/link';
import { chip, W, P } from './parts';
import styles from '@/styles/pages/learn.module.scss';

export const meta = {
    slug: 'korean-at-eot-deon-vs-deon',
    language: 'ko',
    title: 'Korean -았/었던 vs -던: Describing Things From Your Past',
    shortTitle: '-았/었던 vs -던',
    description: 'Learn when to use -던 (used to, was ...ing) and -았/었던 (once, back then, no longer true) to describe nouns from your past, with clear everyday examples.',
    level: 'Intermediate',
    topic: 'verbs',
    minutes: 9,
    published: '2026-12-22',
    color: 'pink',
    grammar: [
        { form: '-던', label: 'that used to, that was ...ing (repeated or unfinished past)' },
        { form: '-았/었던', label: 'that once was, that I did back then (finished, no longer true)' },
    ],
};

export const faq = [
    {
        q: 'What is the difference between 던 and 았/었던?',
        a: '-던 looks at a past action while it was still going on: a habit (자주 가던 카페, the cafe I used to go to) or something not finished (먹던 빵, the bread I was eating). -았/었던 looks at a past action as finished and over: 작년에 갔던 카페 (the cafe I went to last year).',
    },
    {
        q: 'Can I use 던 for something I did only once?',
        a: 'No. A single, finished event takes -았/었던: 전에 한 번 만났던 사람 (someone I met once before). 한 번 만나던 sounds wrong, because -던 suggests the action was repeated or still going on.',
    },
    {
        q: 'Are 다니던 학교 and 다녔던 학교 the same?',
        a: 'Both mean "the school I went to", and both are correct. 다니던 학교 pictures you during those school days. 다녔던 학교 stresses that it is over and you do not go there now. In many sentences like this one, the difference is small.',
    },
    {
        q: 'How do I use 던 with adjectives and nouns?',
        a: 'Add it to the stem in the same way: 춥던 / 추웠던, 학생이던 / 학생이었던. With adjectives and nouns, -았/었던 is the more common choice and gives a clear "back then, but not now" feeling: 조용했던 동네 (the neighborhood that used to be quiet).',
    },
];

export const quiz = [
    {
        prompt: 'You find a half-eaten sandwich. "Who was eating this?" 이거 누가 ___ 거예요?',
        choices: ['먹던', '먹었던'],
        answer: 0,
        why: 'The sandwich is not finished, so use -던: 먹던 거. 먹었던 would sound like the eating was done and over.',
    },
    {
        prompt: '"Someone I met once before" = 전에 한 번 ___ 사람',
        choices: ['만나던', '만났던'],
        answer: 1,
        why: '한 번 (once) is a single, finished event, so it takes -았/었던: 만났던.',
    },
    {
        prompt: '살다 (to live) + -았/었던 = ?',
        choices: ['살았던', '사았던', '살던'],
        answer: 0,
        why: 'Add 던 to the past form 살았-: 살았던. 살던 is the -던 form, "where I used to live, was living".',
    },
    {
        prompt: '춥다 (to be cold) + -았/었던 = ?',
        hint: '춥다 is a ㅂ irregular adjective.',
        choices: ['춥었던', '추웠던'],
        answer: 1,
        why: 'Before 어, the ㅂ in 춥다 turns into 우: 추워요, 추웠어요, 추웠던. With -던 there is no vowel, so it stays 춥던.',
    },
];

export function Body() {
    return (
        <>
            <section className={styles.answerBox}>
                <p className={styles.label}>The short answer</p>
                <p>
                    Both describe a noun with something from your past. <span lang="ko">-던</span> sees the action
                    while it was still going on: a habit or something left unfinished (<span lang="ko">자주 가던
                    카페</span>, <span lang="ko">마시던 커피</span>). <span lang="ko">-았/었던</span> sees it as done
                    and over: a single event, or something that is no longer true (<span lang="ko">한 번 갔던
                    카페</span>, <span lang="ko">조용했던 동네</span>).
                </p>
            </section>

            <p>
                The <span lang="ko">더</span> in both forms marks a memory: something you saw or lived through and
                are now looking back on. If you have read{' '}
                <Link href="/learn/korean-deorago-deon-retrospective">-더라고요 and -던</Link>, you have met them
                already. This lesson goes deeper into how to choose between the two.
            </p>

            <h2 id="forms">1. How to make them</h2>
            <p>
                For <span lang="ko">-던</span>, add <span lang="ko">던</span> straight to the stem. Nothing changes,
                not even with ㄹ or irregular stems. For <span lang="ko">-았/었던</span>, make the past form first
                (<span lang="ko">갔-, 먹었-, 했-</span>), then add <span lang="ko">던</span>.
            </p>
            <div className={styles.tableWrap}>
                <table className={styles.table}>
                    <thead>
                        <tr><th>Dictionary form</th><th>-던</th><th>-았/었던</th></tr>
                    </thead>
                    <tbody>
                        <tr><td lang="ko">가다 (go)</td><td lang="ko">가던</td><td lang="ko">갔던</td></tr>
                        <tr><td lang="ko">먹다 (eat)</td><td lang="ko">먹던</td><td lang="ko">먹었던</td></tr>
                        <tr><td lang="ko">살다 (live)</td><td lang="ko">살던</td><td lang="ko">살았던</td></tr>
                        <tr><td lang="ko">듣다 (hear, listen)</td><td lang="ko">듣던</td><td lang="ko">들었던</td></tr>
                        <tr><td lang="ko">하다 (do)</td><td lang="ko">하던</td><td lang="ko">했던</td></tr>
                        <tr><td lang="ko">춥다 (cold)</td><td lang="ko">춥던</td><td lang="ko">추웠던</td></tr>
                        <tr><td lang="ko">학생이다 (be a student)</td><td lang="ko">학생이던</td><td lang="ko">학생이었던</td></tr>
                    </tbody>
                </table>
            </div>
            <p>
                After a noun that ends in a vowel, <span lang="ko">이었던</span> usually shortens to{' '}
                <span lang="ko">였던</span>: <span lang="ko">가수였던 친구</span> (a friend who used to be a singer).
            </p>

            <h2 id="deon">2. -던: habits and unfinished actions</h2>
            <p>
                Use <span lang="ko">-던</span> when the action was repeated over a period of time (&ldquo;used
                to&rdquo;), or when it was going on and never got finished. It also covers things you used for a
                while and then passed on, like an old phone or laptop.
            </p>
            <Example
                words={[chip(W('학생', 'student')), chip(W('때', 'time, when')), chip(W('매일', 'every day')), chip(W('가', 'go', '가다'), P('던', 'that I used to (repeated past)')), chip(W('분식집', 'snack bar (cheap Korean food)'), P('이', 'subject')), chip(W('아직', 'still')), chip(W('있어요', 'is there', '있다'))]}
                translation="The snack bar I went to every day as a student is still there."
            />
            <Example
                words={[chip(W('이거', 'this (thing)')), chip(W('제', 'I (humble, before 가)'), P('가', 'subject')), chip(W('마시', 'drink', '마시다'), P('던', 'that I was ...ing (unfinished)')), chip(W('커피', 'coffee'), P('예요', 'is'))]}
                translation="This is the coffee I was drinking."
                note="The coffee is not finished yet. 마신 커피 would be coffee that is all gone."
            />
            <Example
                words={[chip(W('아까', 'a little while ago')), chip(W('하', 'do', '하다'), P('던', 'that you were ...ing (unfinished)')), chip(W('얘기', 'talk, story')), chip(W('마저', 'the rest, to the end')), chip(W('해', 'do (하다 becomes 해)', '하다')), chip(W('주세요', 'please (do for me)', '주다'))]}
                translation="Please finish what you were saying earlier."
            />
            <Example
                words={[chip(W('제', 'I (humble, before 가)'), P('가', 'subject')), chip(W('쓰', 'use', '쓰다'), P('던', 'that I used (for a while)')), chip(W('노트북', 'laptop'), P('을', 'object')), chip(W('동생', 'younger sibling'), P('한테', 'to')), chip(W('줬어요', 'gave', '주다'))]}
                translation="I gave my old laptop to my younger sibling."
                note="쓰던 물건 is the usual way to say secondhand or used things."
            />

            <h2 id="eotdeon">3. -았/었던: once, back then, not anymore</h2>
            <p>
                Use <span lang="ko">-았/었던</span> when the action is complete. It fits a single event (&ldquo;the
                day we first met&rdquo;), and anything that was true back then but is not true now. It often
                sounds like you are pulling up a memory.
            </p>
            <Example
                words={[chip(W('전', 'before'), P('에', 'at (time)')), chip(W('한', 'one')), chip(W('번', 'time (counting)')), chip(W('만났', 'met', '만나다'), P('던', 'that (finished past, once)')), chip(W('사람', 'person'), P('이에요', 'is'))]}
                translation="It's someone I met once before."
            />
            <Example
                words={[chip(W('우리', 'we, our')), chip(W('처음', 'first, for the first time')), chip(W('만났', 'met', '만나다'), P('던', 'that (finished past, a memory)')), chip(W('날', 'day')), chip(W('기억나요', 'do you remember', '기억나다'))]}
                translation="Do you remember the day we first met?"
            />
            <Example
                words={[chip(W('어릴', 'young (modifier -(으)ㄹ, before 때)', '어리다')), chip(W('때', 'time, when')), chip(W('싫어했', 'disliked', '싫어하다'), P('던', 'that (back then, not anymore)')), chip(W('채소', 'vegetable'), P('를', 'object')), chip(W('지금', 'now'), P('은', 'topic, contrast')), chip(W('잘', 'well')), chip(W('먹어요', 'eat', '먹다'))]}
                translation="Now I eat the vegetables I hated as a kid."
            />
            <Tutor>
                Look for clue words. <span lang="ko">자주, 매일, 늘</span> (often, every day, always) point to a
                habit, so <span lang="ko">-던</span> is natural. <span lang="ko">한 번, 처음, 그때</span> (once,
                for the first time, that time) point to one finished event, so use <span lang="ko">-았/었던</span>.
            </Tutor>

            <h2 id="states">4. Adjectives and nouns: what used to be true</h2>
            <p>
                With adjectives and nouns, <span lang="ko">-았/었던</span> is the everyday choice. It clearly says
                &ldquo;it was like that, and now it has changed&rdquo;. <span lang="ko">-던</span> also works, often
                for a state that lasted for a while and then ended.
            </p>
            <Example
                words={[chip(W('조용했', 'was quiet', '조용하다'), P('던', 'that (back then, not anymore)')), chip(W('동네', 'neighborhood'), P('가', 'subject')), chip(W('지금', 'now'), P('은', 'topic, contrast')), chip(W('많이', 'a lot')), chip(W('복잡해졌어요', 'has gotten busy, crowded', '복잡해지다'))]}
                translation="The neighborhood that used to be quiet has gotten really busy."
            />
            <Example
                words={[chip(W('아프', 'hurt', '아프다'), P('던', 'that had been (a state that lasted)')), chip(W('다리', 'leg'), P('가', 'subject')), chip(W('이제', 'now')), chip(W('다', 'all, completely')), chip(W('나았어요', 'got better, healed', '낫다'))]}
                translation="My leg that had been hurting is all better now."
            />
            <Example
                words={[chip(W('가수', 'singer'), P('였던', 'who used to be (noun + 이었던)')), chip(W('친구', 'friend'), P('가', 'subject')), chip(W('지금', 'now'), P('은', 'topic, contrast')), chip(W('카페', 'cafe'), P('를', 'object')), chip(W('해요', 'runs (a business)', '하다'))]}
                translation="My friend who used to be a singer runs a cafe now."
            />

            <h2 id="both">5. When both work</h2>
            <p>
                Don&rsquo;t worry if a sentence seems to allow both. It often does, and the difference is only in
                how you picture the past.
            </p>
            <div className={styles.tableWrap}>
                <table className={styles.table}>
                    <thead>
                        <tr><th>-던</th><th>-았/었던</th></tr>
                    </thead>
                    <tbody>
                        <tr><td><span lang="ko">제가 다니던 학교</span><br />the school I went to (during those days)</td><td><span lang="ko">제가 다녔던 학교</span><br />the school I went to (it&rsquo;s over now)</td></tr>
                        <tr><td><span lang="ko">살던 집</span><br />the house I was living in</td><td><span lang="ko">살았던 집</span><br />the house I once lived in</td></tr>
                        <tr><td><span lang="ko">먹던 빵</span><br />the bread I was eating (some is left)</td><td><span lang="ko">먹었던 빵</span><br />the bread I ate (back then)</td></tr>
                    </tbody>
                </table>
            </div>
            <p>
                Only two cases are clear-cut: an action you did <strong>once</strong> needs{' '}
                <span lang="ko">-았/었던</span>, and an action that is <strong>not finished</strong> needs{' '}
                <span lang="ko">-던</span>.
            </p>

            <TryIt placeholder="예: 어렸을 때 자주 가던 공원에 다시 가 봤어요." />

            <h2 id="next">Keep going</h2>
            <p>
                Songs about the past are full of <span lang="ko">-던</span> and <span lang="ko">-았/었던</span>.
                Open a song in <Link href="/lyrics">Hanbok Lyrics</Link> and tap a line to see every ending
                explained. For more detail, see <Link href="/grammar/deon-used-to">-던</Link> and{' '}
                <Link href="/grammar/gon-hada-used-to">-곤 하다</Link> (used to). To review how modifiers work, read{' '}
                <Link href="/learn/korean-noun-modifiers">noun modifiers</Link>, and for sharing what you saw, go back
                to <Link href="/learn/korean-deorago-deon-retrospective">-더라고요 and -던</Link>.
            </p>
        </>
    );
}
