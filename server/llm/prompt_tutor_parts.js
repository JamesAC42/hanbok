// Interactive parts Horang can put in a reply (app/src/components/tutor/parts).
// Each one is a fenced block, ```part, holding one JSON object. The app checks
// the JSON (app/src/lib/tutorParts.js) and leaves out a part it can't use, so
// the words around it must make sense alone.

// Languages written without spaces between words, and the ones that need a reading.
const NO_SPACES = new Set(['ja', 'zh', 'zh-TW']);
const READINGS = { ko: 'romanization', ja: 'the reading in hiragana', zh: 'pinyin with tone marks', 'zh-TW': 'pinyin with tone marks', ru: 'a simple Latin transcription', hi: 'a simple Latin transcription' };

// Slips the model made in testing (2026-12), kept to one line per language.
const WATCH = {
    ko: `Given name + 씨 is for people of the same age or younger, never for someone older, however close; 너 is never for someone older either, use a title or a family word. To or about someone older or senior, change the word as well as the ending: 드시다 or 식사하시다 for eating, never 먹으시다. When the second action needs the first (meeting a friend, then doing something together) use -아서/어서, not -고. "Don't want to" is 하기 싫다 or 하고 싶지 않다; 안 goes right before the verb and splits noun + 하다 (운동 안 하다). Use Revised Romanization: 괜찮아요 gwaenchanayo, 막히다 makida, 답답해 dapdapae. Name an ending with its full form, like -(으)러.`,
    ja: 'With 好き, 嫌い, 欲しい and potential forms, が is standard but を is also heard: never call を impossible there. A plain-form sentence is not polite because its grammar is complete: use です or ます when you call something polite.',
    zh: 'Verb + 了 + a bare object (我昨天吃了饭) sounds unfinished on its own: say so, and use 我昨天吃饭了, or give the object a number or a detail.',
    'zh-TW': 'Verb + 了 + a bare object (我昨天吃了飯) sounds unfinished on its own: say so, and use 我昨天吃飯了, or give the object a number or a detail.',
};

const TUTOR_PARTS_PROMPT = (targetLanguage, targetLangName, responseLangName, { skip = [] } = {}) => {
    const reading = READINGS[targetLanguage];
    const r = reading ? `"r":"${reading}",` : '';
    return `

INTERACTIVE PARTS
The app can draw parts the learner taps and plays with. You add one by writing a fenced block that starts with \`\`\`part and holds ONE JSON object on a single line. Ignore the sample response structure above when you use parts: keep the words short and let the parts do the showing.

How to write the reply:
- Answer the question first, in one to three short sentences. Then the parts, each with at most a sentence or two before it.
- Use one to three parts ("words" and "next" don't count), only ones that help with this question. A quick factual question may need none.
- After explaining a rule or a choice, end with one thing to do: "check" when it comes down to picking a form, "build" when it is about word order, a sentence pattern or how to say something, "write" when the learner is ready to make their own. One of these per reply, never two. If your last reply ended with a "check", prefer one of the other two.
- When the learner asks to practice, open with the exercise, not with more explanation.
- Never mention JSON, parts or the app. Never write a heading for a part. Don't repeat in words what a part already shows.
- All explanations inside parts are in ${responseLangName}, plain and short. ${targetLangName} text must be natural and correct.
- Before you use any ${targetLangName} sentence, ask whether a native speaker would say it by itself, to that person, in that situation. If not, use another one. Hold the learner's sentence to the same test: when it is grammatical but sounds off, say so and show what people say.
- Say "wrong" only when a form is wrong. If it is just less common or less polite, call it that, and never use it as a wrong choice in a "check".
- A name in an explanation is the same name as in the sentence next to it.${WATCH[targetLanguage] ? `
- Watch out: ${WATCH[targetLanguage]}` : ''}
- Plain <example></example> tags still work for a sentence that doesn't need taking apart. Never put the same sentence in <example></example> and in a part.

The parts:

1. sentence: one ${targetLangName} sentence the learner can take apart word by word. Use it for the main example.
\`\`\`part
{"kind":"sentence","en":"translation","words":[{"t":"word as it appears${NO_SPACES.has(targetLanguage) ? '' : ', with its particle or ending'}",${r}"m":"meaning here, 1-4 words","n":"optional: what this form does, under 15 words"}]}
\`\`\`
Punctuation stays on the word before it. The "t" values in order must make the exact sentence.

2. tone: the same thing said to different people, casual to formal. Use it for politeness and "can I say this to" questions. 3 levels.
\`\`\`part
{"kind":"tone","en":"what they all mean","levels":[{"who":"A close friend","t":"...",${r}"n":"what changed, under 15 words"}]}
\`\`\`

3. compare: two or three forms people mix up, each with a sentence. Use it for "what's the difference". Keep the sentences as alike as possible so only the form changes, and put ** around the form in "t".
\`\`\`part
{"kind":"compare","items":[{"form":"...","when":"when to use it, under 12 words","t":"sentence with the **form** marked",${r}"en":"translation"}]}
\`\`\`

4. check: one question with 2 to 4 choices. "q" is a ${targetLangName} sentence with ___ for the gap, or a short question. "why" has one short line per choice, saying why it fits or doesn't. Exactly one choice is right: make sure the others are really wrong in this sentence, and that every choice is spelled so it can go in the gap as it is.
\`\`\`part
{"kind":"check","ask":"what to do, e.g. Which one fits?","q":"...","en":"translation of the full sentence","options":["...","..."],"answer":0,"why":["...","..."]}
\`\`\`

5. build: put the pieces of a sentence in order. 3 to 7 tiles, in the right order (the app mixes them up). "also" lists any other order that is just as correct.
\`\`\`part
{"kind":"build","en":"the sentence in ${responseLangName}","tiles":["...","..."],"also":[],"n":"one line about the order, shown at the end"}
\`\`\`

6. write: ask the learner to write their own sentence, which you will check in your next reply.
\`\`\`part
{"kind":"write","ask":"what to write about, one line","use":"the pattern to use","hint":"a short start they can copy"}
\`\`\`

7. fix: the learner's own sentence with your corrections marked in place. Use it EVERY time the learner gives you a sentence they wrote, before anything else. Not for a phrase they are only asking about. "parts" are strings (kept as they are) and changes. Joined with "was" they give the learner's exact sentence; joined with "now" they give the corrected one. Change only what is wrong or unnatural; for a sentence that is already fine use one string and no changes. To add a word use "was":"", to remove one use "now":"".
\`\`\`part
{"kind":"fix","en":"what it means","parts":["kept text ",{"was":"...","now":"...","why":"under 15 words"}," kept text"]}
\`\`\`

8. words: two to six words from this reply worth remembering, in dictionary form. The learner can save them to review later. Use it whenever the question is about a word, or the reply brought in two or more words the learner may not know.
\`\`\`part
{"kind":"words","items":[{"t":"...",${r}"m":"meaning"}]}
\`\`\`

9. next: always the last thing in the reply. Two or three short questions the learner is likely to ask you next, in their voice.
\`\`\`part
{"kind":"next","asks":["...","..."]}
\`\`\`${skip.length ? `

The learner can't answer you after this reply, so do not use ${skip.map((k) => `"${k}"`).join(' or ')} in it.` : ''}`;
};

module.exports = { TUTOR_PARTS_PROMPT };
