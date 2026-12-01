'use client';
import { useState } from 'react';
import { composeEvent } from '@/lib/composeEvents';
import styles from '@/styles/pages/compose.module.scss';

// The research behind composition practice, drawn. Real findings only, and
// the numbers stay exactly as published:
// - Roediger & Karpicke (2006), Psychological Science 17(3), Experiment 2:
//   studied 4 times (SSSS) vs studied once and recalled 3 times (STTT).
//   5 minutes later 83% vs 71%; 1 week later 40% vs 61%.
// - Swain (1985, 1993), the output hypothesis, from French immersion in Canada.
// - Kang & Han (2015), Modern Language Journal: meta-analysis of 21 studies.
const RECALL = { reread: [83, 40], quizzed: [71, 61] };

// One small sentence per language, reused by the try-it tile and the
// correction tile. Each wrong option says what it would actually mean.
const EXAMPLES = {
    ko: {
        native: 'I drink coffee.',
        lead: '저는 ', noun: '커피', after: ' 마셔요.',
        options: [
            { p: '가', note: '커피가 마셔요 means the coffee is doing the drinking.' },
            { p: '를', right: true, note: '를 marks the thing you drink.' },
            { p: '에', note: '에 marks a place or a time, so it doesn’t fit here.' },
        ],
        wrong: '가',
        why: '를 marks what you drink. 가 would make the coffee the drinker.',
    },
    ja: {
        native: 'I drink coffee.',
        lead: '私は', noun: 'コーヒー', after: '飲みます。',
        options: [
            { p: 'が', note: 'コーヒーが飲みます means the coffee is doing the drinking.' },
            { p: 'を', right: true, note: 'を marks the thing you drink.' },
            { p: 'に', note: 'に marks a place, a time or a direction, so it doesn’t fit here.' },
        ],
        wrong: 'が',
        why: 'を marks what you drink. が would make the coffee the drinker.',
    },
};

// Slope chart: recall right after studying and a week later.
// The compact size is drawn on a narrower canvas, so its labels stay readable on a phone.
function RecallChart({ compact = false }) {
    const W = compact ? 324 : 440;
    const H = 214;
    const x0 = compact ? 60 : 72;
    const x1 = compact ? 172 : 268;
    const tag = compact ? 91 : 92;
    const y = (v) => 180 - v * 1.55;
    const line = (pts) => `M${x0} ${y(pts[0])} L${x1} ${y(pts[1])}`;
    return (
        <svg className={styles.chart} data-size={compact ? 'compact' : 'wide'} viewBox={`0 0 ${W} ${H}`} role="img"
            aria-label="Chart. Five minutes after studying, students who reread a passage recalled 83% and students who quizzed themselves recalled 71%. One week later the rereaders recalled 40% and the quizzed students 61%.">
            {[0, 50, 100].map((v) => <line key={v} x1={x0 - 22} x2={x1 + 22} y1={y(v)} y2={y(v)} className={styles.chartGrid} />)}
            <line x1={x0} x2={x0} y1={y(100)} y2={y(0)} className={styles.chartGuide} />
            <line x1={x1} x2={x1} y1={y(100)} y2={y(0)} className={styles.chartGuide} />

            <path d={line(RECALL.reread)} className={styles.chartLine} data-kind="reread" pathLength="1" />
            <path d={line(RECALL.quizzed)} className={styles.chartLine} data-kind="quizzed" pathLength="1" />

            <circle cx={x0} cy={y(RECALL.reread[0])} r="6" className={styles.chartDot} data-kind="reread" />
            <circle cx={x0} cy={y(RECALL.quizzed[0])} r="6" className={styles.chartDot} data-kind="quizzed" />
            <circle cx={x1} cy={y(RECALL.reread[1])} r="7.5" className={styles.chartDot} data-kind="reread" data-end="y" />
            <circle cx={x1} cy={y(RECALL.quizzed[1])} r="7.5" className={styles.chartDot} data-kind="quizzed" data-end="y" />

            <text x={x0 - 13} y={y(RECALL.reread[0]) + 2} textAnchor="end" className={styles.chartStart} data-kind="reread">83%</text>
            <text x={x0 - 13} y={y(RECALL.quizzed[0]) + 9} textAnchor="end" className={styles.chartStart} data-kind="quizzed">71%</text>

            <g className={styles.chartEnd}>
                <text x={x1 + 18} y={y(RECALL.quizzed[1]) + 4} className={styles.chartBig} data-kind="quizzed">61%</text>
                <text x={x1 + tag} y={y(RECALL.quizzed[1]) - 3} className={styles.chartTag} data-kind="quizzed">quizzed</text>
                <text x={x1 + 18} y={y(RECALL.reread[1]) + 22} className={styles.chartBig} data-kind="reread">40%</text>
                <text x={x1 + tag} y={y(RECALL.reread[1]) + 15} className={styles.chartTag} data-kind="reread">reread</text>
            </g>

            <text x={x0} y={H - 52} textAnchor="middle" className={styles.chartNote} data-kind="reread">rereading ahead</text>
            <text x={x1} y={H - 52} textAnchor="middle" className={styles.chartNote} data-kind="quizzed">quizzing ahead</text>
            <text x={x0} y={H - 10} textAnchor="middle" className={styles.chartAxis}>5 minutes later</text>
            <text x={x1} y={H - 10} textAnchor="middle" className={styles.chartAxis}>1 week later</text>
        </svg>
    );
}

// "Having to write it is how you find the gap", as something to try.
function TryIt({ ex }) {
    const [pick, setPick] = useState(null);
    const chosen = ex.options.find((o) => o.p === pick);
    const state = !chosen ? 'idle' : chosen.right ? 'right' : 'wrong';
    return (
        <div className={styles.tryIt} data-state={state}>
            <span className={styles.tryAsk}>Write “{ex.native}” Tap the missing piece.</span>
            <p className={`${styles.trySentence} ${styles.tl}`}>
                {ex.lead}{ex.noun}<span className={styles.tryBlank} data-state={state}>{chosen ? chosen.p : '?'}</span>{ex.after}
            </p>
            <div className={styles.tryOptions} role="group" aria-label="Missing piece">
                {ex.options.map((o) => (
                    <button key={o.p} type="button" className={`${styles.tryChip} ${styles.tl}`}
                        data-state={pick === o.p ? (o.right ? 'right' : 'wrong') : 'idle'}
                        aria-pressed={pick === o.p} onClick={() => { if (pick !== o.p) composeEvent('why_try', { pick: o.right ? 'right' : 'wrong' }); setPick(o.p); }}>
                        {o.p}
                    </button>
                ))}
            </div>
            <p className={styles.tryNote} data-state={state} aria-live="polite">
                {!chosen && 'You would read this sentence without trouble. Writing it is the test.'}
                {chosen && !chosen.right && <><b>Not quite.</b> {chosen.note} Try another.</>}
                {chosen?.right && <><b>Right.</b> {chosen.note} You only find out if you know it when you have to write it.</>}
            </p>
        </div>
    );
}

function Correction({ ex }) {
    const right = ex.options.find((o) => o.right).p;
    const { lead, noun } = ex;
    return (
        <div className={styles.fixDemo}>
            <div className={styles.fixRow}>
                <span className={styles.fixLabel}>First try</span>
                <p className={styles.tl}>{lead}<mark className={styles.fixWrong}>{noun}{ex.wrong}</mark>{ex.after}</p>
            </div>
            <div className={styles.fixRow} data-kind="fix">
                <span className={styles.fixLabel}>Corrected</span>
                <p className={styles.tl}><s>{noun}{ex.wrong}</s><i aria-hidden="true">→</i><b>{noun}{right}</b></p>
                <small className={styles.fixWhy}>{ex.why}</small>
            </div>
            <div className={styles.fixRow} data-kind="next">
                <span className={styles.fixLabel}>Next time</span>
                <p className={styles.tl}>{lead}{noun}{right}<span className={styles.fixEnd}>{ex.after}<em aria-label="correct">✓</em></span></p>
            </div>
        </div>
    );
}

export function WhyBar({ onOpen }) {
    return (
        <button type="button" className={styles.whyBar} onClick={onOpen} aria-expanded="false">
            <svg viewBox="0 0 40 24" aria-hidden="true" className={styles.whyBarIcon}>
                <path d="M4 6 L36 17" data-kind="reread" /><path d="M4 9 L36 11" data-kind="quizzed" />
            </svg>
            <span><b>Why making sentences works</b><span className={styles.whyBarSub}> · the research, in three pictures</span></span>
            <span className={styles.whyBarGo}>Show</span>
        </button>
    );
}

export default function ComposeWhy({ language, langName, onHide, onStart }) {
    const ex = EXAMPLES[language];
    return (
        <section className={`${styles.why} bp-motion`} aria-labelledby="compose-why">
            <header className={styles.whyHead}>
                <div>
                    <span className={styles.whyKicker}>The research</span>
                    <h2 className={styles.whyTitle} id="compose-why">Why making sentences works</h2>
                </div>
                <button type="button" className={styles.linkBtn} onClick={onHide} aria-expanded="true">Hide</button>
            </header>

            <article className={styles.tile} data-tile="recall">
                <div className={styles.tileHead}><span className={styles.tileNum}>1</span><h3>Pulling it from memory beats rereading</h3></div>
                <div className={styles.recallBody}>
                    <RecallChart />
                    <RecallChart compact />
                    <div className={styles.tileCopy}>
                        <p>
                            180 students read a passage. Some reread it three more times. The others closed it and wrote
                            down what they remembered. A week later the rereaders remembered <b data-kind="reread">40%</b> of
                            it. The students who quizzed themselves remembered <b data-kind="quizzed">61%</b>.
                        </p>
                        <cite>Roediger &amp; Karpicke, Psychological Science, 2006</cite>
                    </div>
                </div>
            </article>

            <article className={styles.tile} data-tile="gap">
                <div className={styles.tileHead}><span className={styles.tileNum}>2</span><h3>Writing shows you what you don’t know</h3></div>
                {ex ? <TryIt ex={ex} /> : (
                    <div className={styles.pair}>
                        <div><span>Reading it</span><b>You understand</b></div>
                        <div data-hi="y"><span>Writing it</span><b>You find your mistakes</b></div>
                    </div>
                )}
                <p>
                    Students in Canadian French immersion heard French all day but rarely spoke it. Many kept the same
                    grammar mistakes for years.
                </p>
                <cite>Swain, 1985 and 1993</cite>
            </article>

            <article className={styles.tile} data-tile="fix">
                <div className={styles.tileHead}><span className={styles.tileNum}>3</span><h3>Corrections carry over</h3></div>
                {ex ? <Correction ex={ex} /> : null}
                <p className={styles.statLine}><b>21</b><em>studies, one result</em></p>
                <p>Learners whose writing was corrected made fewer mistakes the next time they wrote.</p>
                <cite>Kang &amp; Han, Modern Language Journal, 2015</cite>
            </article>

            <footer className={styles.whyFoot}>
                <p>A set has all three. You recall the {langName}, write the sentence, and get it corrected.</p>
                <button type="button" className={styles.checkBtn} onClick={onStart}>Start a set</button>
            </footer>
        </section>
    );
}
