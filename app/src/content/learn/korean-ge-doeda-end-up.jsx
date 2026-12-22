import Example from '@/components/learn/Example';
import Tutor from '@/components/learn/Tutor';
import TryIt from '@/components/learn/TryIt';
import Link from 'next/link';
import { chip, W, P } from './parts';
import styles from '@/styles/pages/learn.module.scss';

export const meta = {
    slug: 'korean-ge-doeda-end-up',
    language: 'ko',
    title: 'Korean -게 되다: "End Up", "Come To" and "Get To"',
    shortTitle: 'End up, come to (-게 되다)',
    description: 'Learn Korean -게 되다 for things that happen without your choice: end up, come to, get to. See how it differs from -기로 하다 and why news uses -게 됐어요.',
    level: 'Intermediate',
    topic: 'expressing',
    minutes: 8,
    published: '2026-12-22',
    color: 'read',
    grammar: [
        { form: '-게 되다', label: 'end up, come to, get to' },
        { form: '-게 됐어요', label: 'it turned out that, I have ended up (also for news)' },
        { form: '-게 될 거예요', label: 'will end up, will get to' },
        { form: '-기로 하다', label: 'decide to (your own choice)' },
    ],
};

export const faq = [
    {
        q: 'What does 게 되다 mean in Korean?',
        a: '-게 되다 shows a change that happened because of circumstances, not because you planned it. It can be "end up" (못 가게 됐어요, I ended up not being able to go), "come to" (좋아하게 됐어요, I came to like it) or "get to" (만나게 됐어요, I got to meet them).',
    },
    {
        q: 'What is the difference between 게 되다 and 기로 하다?',
        a: '-기로 하다 is a decision: you chose it. -게 되다 is how things turned out. 이사하기로 했어요 means "I decided to move". 이사하게 됐어요 means "I am moving" because of work, family or luck, not just your own choice.',
    },
    {
        q: 'Why do Koreans say 결혼하게 됐어요?',
        a: 'Announcing news with -게 됐어요 sounds modest. Even when you made the choice, it presents the news as something that just worked out, not as a boast. It is very common for weddings, new jobs and moves.',
    },
    {
        q: 'Is it 돼요 or 되요?',
        a: 'It is 돼요. 되다 + 어요 becomes 되어요, which shortens to 돼요. In the same way, the past is 됐어요 (from 되었어요), never 됬어요. Use 되 only before endings that do not start with 어: 되고, 되면, 될 거예요.',
    },
];

export const quiz = [
    {
        prompt: '듣다 (to hear) + -게 되다 (polite, now) = ?',
        hint: '게 starts with a consonant.',
        choices: ['듣게 돼요', '들게 돼요'],
        answer: 0,
        why: 'The ㄷ in 듣다 only changes before a vowel. 게 starts with ㄱ, so the stem stays as it is: 듣게 돼요.',
    },
    {
        prompt: 'You chose to quit coffee by yourself. Which fits better?',
        choices: ['커피를 끊기로 했어요.', '커피를 끊게 됐어요.'],
        answer: 0,
        why: 'A decision you made is -기로 하다. -게 됐어요 sounds like something (a doctor, your health) made it happen.',
    },
    {
        prompt: 'Your company is sending you to Japan. Tell a friend:',
        choices: ['일본에 가기로 했어요.', '일본에 가게 됐어요.'],
        answer: 1,
        why: 'The company decided, not you, so -게 됐어요 fits: "I am going to Japan (as it turns out)".',
    },
    {
        prompt: 'Which spelling is correct?',
        choices: ['다음 주에 이사하게 됐어요.', '다음 주에 이사하게 됬어요.'],
        answer: 0,
        why: '되었어요 shortens to 됐어요. 됬어요 is a very common spelling mistake, even among Koreans.',
    },
];

export function Body() {
    return (
        <>
            <section className={styles.answerBox}>
                <p className={styles.label}>The short answer</p>
                <p>
                    Add <span lang="ko">-게 되다</span> to a verb to say something happened because of
                    circumstances, not your own plan: &ldquo;end up&rdquo;, &ldquo;come to&rdquo; or &ldquo;get
                    to&rdquo;. If you made the choice, use <span lang="ko">-기로 하다</span> instead. To share news
                    modestly, Koreans say <span lang="ko">-게 됐어요</span>.
                </p>
            </section>

            <p>
                English speakers often say &ldquo;I&rsquo;m moving to Busan&rdquo; without saying why. Korean likes
                to show whether you chose something or it just happened to you. <span lang="ko">-게 되다</span> is
                the &ldquo;it just happened&rdquo; side. You will hear it constantly in the past tense,{' '}
                <span lang="ko">-게 됐어요</span>.
            </p>

            <h2 id="forms">1. How to make it</h2>
            <p>
                Take any verb stem and add <span lang="ko">게</span>, then conjugate <span lang="ko">되다</span>.
                Because <span lang="ko">게</span> starts with a consonant, the stem never changes, even for
                irregular verbs like <span lang="ko">듣다</span> or <span lang="ko">돕다</span>.
            </p>
            <div className={styles.tableWrap}>
                <table className={styles.table}>
                    <thead>
                        <tr><th>Dictionary form</th><th>Now</th><th>Past</th><th>Future</th></tr>
                    </thead>
                    <tbody>
                        <tr><td lang="ko">가다 (go)</td><td lang="ko">가게 돼요</td><td lang="ko">가게 됐어요</td><td lang="ko">가게 될 거예요</td></tr>
                        <tr><td lang="ko">먹다 (eat)</td><td lang="ko">먹게 돼요</td><td lang="ko">먹게 됐어요</td><td lang="ko">먹게 될 거예요</td></tr>
                        <tr><td lang="ko">알다 (know)</td><td lang="ko">알게 돼요</td><td lang="ko">알게 됐어요</td><td lang="ko">알게 될 거예요</td></tr>
                        <tr><td lang="ko">듣다 (hear)</td><td lang="ko">듣게 돼요</td><td lang="ko">듣게 됐어요</td><td lang="ko">듣게 될 거예요</td></tr>
                        <tr><td lang="ko">일하다 (work)</td><td lang="ko">일하게 돼요</td><td lang="ko">일하게 됐어요</td><td lang="ko">일하게 될 거예요</td></tr>
                        <tr><td lang="ko">좋아하다 (like)</td><td lang="ko">좋아하게 돼요</td><td lang="ko">좋아하게 됐어요</td><td lang="ko">좋아하게 될 거예요</td></tr>
                    </tbody>
                </table>
            </div>
            <Tutor>
                The only tricky part is spelling <span lang="ko">되다</span>. Before <span lang="ko">어</span>, it
                merges into <span lang="ko">돼</span>: <span lang="ko">돼요, 됐어요</span>. Before anything else, it
                stays <span lang="ko">되</span>: <span lang="ko">되면, 될 거예요</span>. Many Koreans mix these up
                too, so getting it right will impress people!
            </Tutor>

            <h2 id="end-up">2. &ldquo;End up&rdquo; and &ldquo;come to&rdquo;</h2>
            <p>
                Use it for changes that came from outside: work, weather, other people, or just time passing. It
                can be bad news (&ldquo;ended up not going&rdquo;) or a slow change in you (&ldquo;came to like
                it&rdquo;).
            </p>
            <Example
                words={[chip(W('회사', 'company')), chip(W('일', 'work')), chip(W('때문에', 'because of')), chip(W('부산', 'Busan'), P('으로', 'to (direction)')), chip(W('이사하', 'move (house)', '이사하다'), P('게', '(with 되다: end up)')), chip(W('됐어요', 'it turned out, ended up', '되다'))]}
                translation="Because of work, I'm moving to Busan."
                note="The company made the call, so it is 이사하게 됐어요, not 이사하기로 했어요."
            />
            <Example
                words={[chip(W('비', 'rain')), chip(W('때문에', 'because of')), chip(W('여행', 'trip'), P('을', 'object')), chip(W('못', 'cannot')), chip(W('가', 'go', '가다'), P('게', '(with 되다: end up)')), chip(W('됐어요', 'it turned out, ended up', '되다'))]}
                translation="Because of the rain, we couldn't go on the trip after all."
            />
            <Example
                words={[chip(W('한국', 'Korea')), chip(W('드라마', 'drama'), P('를', 'object')), chip(W('보', 'watch', '보다'), P('다가', 'while ...ing, and then')), chip(W('한국어', 'Korean (language)'), P('를', 'object')), chip(W('좋아하', 'like', '좋아하다'), P('게', '(with 되다: come to)')), chip(W('됐어요', 'came to', '되다'))]}
                translation="Watching Korean dramas, I came to love the Korean language."
            />

            <h2 id="get-to">3. &ldquo;Get to&rdquo; and new abilities</h2>
            <p>
                <span lang="ko">-게 되다</span> is not only for bad luck. It also covers lucky chances and things you
                can now do. <span lang="ko">알게 되다</span> (come to know, find out) is one of the most common
                phrases in Korean.
            </p>
            <Example
                words={[chip(W('덕분', 'thanks (to)'), P('에', '(덕분에: thanks to that)')), chip(W('좋은', 'good', '좋다')), chip(W('사람들', 'people'), P('을', 'object')), chip(W('많이', 'many, a lot')), chip(W('알', 'know', '알다'), P('게', '(with 되다: come to)')), chip(W('됐어요', 'came to, got to', '되다'))]}
                translation="Thanks to that, I got to know a lot of good people."
            />
            <Example
                words={[chip(W('이제', 'now')), chip(W('매운', 'spicy', '맵다')), chip(W('음식', 'food'), P('도', 'even, also')), chip(W('잘', 'well')), chip(W('먹', 'eat', '먹다'), P('게', '(with 되다: come to)')), chip(W('됐어요', 'came to, can now', '되다'))]}
                translation="Now I can even eat spicy food just fine."
            />

            <h2 id="news">4. -기로 하다 vs -게 되다, and sharing news</h2>
            <p>
                <span lang="ko">-기로 하다</span> means &ldquo;decide to&rdquo;. It puts you in charge.{' '}
                <span lang="ko">-게 되다</span> takes you out of it. That is why Koreans love{' '}
                <span lang="ko">-게 됐어요</span> for big announcements: it sounds humble, as if things simply
                worked out, even when you chose them.
            </p>
            <ul className={styles.list}>
                <li><strong>Your own decision:</strong> <span lang="ko">한국에 가기로 했어요</span> (I decided to go to Korea)</li>
                <li><strong>How things turned out:</strong> <span lang="ko">한국에 가게 됐어요</span> (I&rsquo;m going to Korea, as it turns out)</li>
            </ul>
            <Example
                words={[chip(W('올해', 'this year'), P('는', 'topic, contrast')), chip(W('고향', 'hometown'), P('에', 'to')), chip(W('안', 'not')), chip(W('가', 'go', '가다'), P('기로', 'to (with 하다: decide to)')), chip(W('했어요', 'decided', '하다'))]}
                translation="I decided not to go home this year."
            />
            <Example
                words={[chip(W('다음', 'next')), chip(W('달', 'month'), P('부터', 'from')), chip(W('서울', 'Seoul'), P('에서', 'in (place of action)')), chip(W('일하', 'work', '일하다'), P('게', '(with 되다: get to)')), chip(W('됐어요', 'it turned out', '되다'))]}
                translation="I'll be working in Seoul from next month."
                note="A typical way to tell friends or coworkers about a new job."
            />
            <Example
                words={[chip(W('저희', 'we (humble)')), chip(W('결혼하', 'get married', '결혼하다'), P('게', '(with 되다)')), chip(W('됐어요', 'it turned out', '되다'))]}
                translation="We're getting married."
                note="The couple decided, of course, but 게 됐어요 makes the news sound modest and polite."
            />

            <TryIt placeholder="예: 한국 친구 덕분에 김치를 좋아하게 됐어요." />

            <h2 id="next">Keep going</h2>
            <p>
                Song lyrics often tell how someone <span lang="ko">사랑하게 됐어</span> (came to love) another
                person. Open a song in <Link href="/lyrics">Hanbok Lyrics</Link> and tap a line to see every ending
                explained. For more detail, see <Link href="/grammar/ge-doeda-end-up">-게 되다</Link>,{' '}
                <Link href="/grammar/giro-hada-decide">-기로 하다</Link> and{' '}
                <Link href="/grammar/go-malda-end-up">-고 말다</Link>, another &ldquo;end up&rdquo; with a stronger
                sense of regret. For more on changes, try <Link href="/grammar/ajida-become">-아/어지다</Link> (become).
            </p>
        </>
    );
}
