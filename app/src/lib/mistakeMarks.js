// Mistakes a breakdown found in the learner's own writing
// (analysis.sentence.mistakes: [{ wrong, fix, why }]).

const clean = (s) => (typeof s === 'string' ? s.trim() : '');

export function usableMistakes(sentence) {
    const list = Array.isArray(sentence?.mistakes) ? sentence.mistakes : [];
    return list
        // Grammar labels sometimes leak in as object_particle; show them as words.
        .map((m) => ({ wrong: clean(m?.wrong), fix: clean(m?.fix), why: clean(m?.why).replace(/([a-z])_([a-z])/g, '$1 $2') }))
        .filter((m) => m.wrong && m.fix && m.wrong !== m.fix);
}

// ---- Korean: respect is not a mistake in casual speech ----
//
// Asked for mistakes, the model also "fixes" casual lines about a parent, a
// teacher or a boss by adding respect: 아버지 회사 갔어 → 가셨어. Koreans say both
// between friends. On 18 lines like that it did so in 15 of 90 runs (Dec 2026),
// and its wording is too touchy to talk it out of it without losing real catches
// (할머니가 집에 있어요 → 계세요). So the app decides: when the line is casual and
// has no respectful form in it, a fix that only adds respect becomes a
// suggestion. A polite line (-요, -니다, 저) or one that already mixes levels
// (할머니께서 밥 먹었어) keeps it as a mistake.

// 시 that belongs to the word itself: 마셨어 is not respectful.
const PLAIN_SI = /[마모부쑤적][시셔셨신실]|[다혹역택도접표잠]시|함께|어저께|그저께/g;
const RESPECT = /께서|께(?![가-힣])|께[는도]|계[시셔셨신실십세]|드[시셔셨신실십세리려렸린릴]|주무[시셔셨신실십세]|진지|말씀|생신|연세|성함|댁에|댁이|[가-힣](?:셨|셔|세요|십니다|시(?=[고는면지던네나니더겠잖])|신(?=[다대])|실(?=[까래]))/;
const isRespectful = (s) => RESPECT.test(String(s || '').replace(PLAIN_SI, ' '));

const POLITE_END = /(?:요|죠|니다|니까|십시오)$/;
const POLITE_WORD = /(?:[어아해에예네래세]요|습니다|합니다|입니다)$/;
const HUMBLE = /^(?:저는|저도|저를|저의|제|제가|저한테|저희.*)$/;
const isCasual = (text) => {
    const parts = String(text || '').split(/[.!?…~\n。！？]+/).map((p) => p.trim()).filter(Boolean);
    if (!parts.length || parts.some((p) => POLITE_END.test(p))) return false;
    return !parts.some((p) => p.split(/[\s,]+/).some((w) => POLITE_WORD.test(w) || HUMBLE.test(w)));
};

// Misspelled whatever the level, so a respectful fix (먹았어 → 드셨어) must not
// hide it: 아 after a stem that takes 어 (the server has the full check,
// llm/mistakesRule.js harmonySlips) and the common irregular and typing slips.
const YANG = new Set([0, 2, 8, 9, 12]); // ㅏ ㅑ ㅗ ㅘ ㅛ
const MERGES = new Set([0, 1, 2, 4, 5, 6, 7, 9, 10, 14, 15, 18]); // 가았 → 갔, 봐았 → 봤, 크었 → 컸
const ALWAYS_MERGES = new Set([0, 4, 6, 9, 14]); // ㅏ ㅓ ㅕ ㅘ ㅝ (깨어 있어 is fine)
const SLIP = /[았었했갔왔겠]써|됬|[듣걷묻싣닫]었|[덥춥맵쉽렵럽겁돕눕]었|오았/;
const syllable = (ch) => (ch >= '가' && ch <= '힣' ? ch.charCodeAt(0) - 0xac00 : null);
const isSlip = (word) => SLIP.test(word) || [...word].some((ch, i) => {
    const code = syllable(ch);
    if (code === null) return false;
    if (code % 28 === 0) {
        const vowel = Math.floor(code / 28) % 21;
        if (/^[았었]/.test(word.slice(i + 1))) return MERGES.has(vowel);
        return ALWAYS_MERGES.has(vowel) && /^[아어](?:[요서도]|$)/.test(word.slice(i + 1)); // 자아 → 자
    }
    return /^(?:았|아(?:[요서도]|$))/.test(word.slice(i + 1)) && !YANG.has(Math.floor(code / 28) % 21);
});

// 할머니가 산 거 → 사신 거, 갈 거야 → 가실 거야: the same ending with 시 in it
const addsSiEnding = (wrong, fix) => {
    const [a, b] = [bare(wrong).at(-1), bare(fix).at(-1)];
    return /^[신실]$/.test(b || '') && a !== b && syllable(a) !== null && syllable(a) % 28 === syllable(b) % 28;
};

// 내일 왔어 → 오셔 fixes the tense, and the respect only came along
const isPast = (s) => [...bare(s)].some((ch) => syllable(ch) !== null && syllable(ch) % 28 === 20 && !/[있겠]/.test(ch));

// 안았어 → 앉으셨어 fixes the word too. The verb before 시 has to be the one that
// was written (왔 → 오셨, 읽었 → 읽으셨), or its respectful partner (먹었 → 드셨).
const PARTNERS = [
    [/드[시셔셨신실십세]|잡수/, /[먹마들]/], [/계[시셔셨신실십세]/, /[있없]/], [/주무/, /[자잤잠잘]/], [/편찮/, /아[프파팠픈플]/],
    [/돌아가/, /[죽돌]/], [/드[리려렸린릴]/, /[주줘줬준줄했해]/], [/말씀/, /[말얘이]/],
];
const onset = (ch) => Math.floor(syllable(ch) / 588);
const sameVerb = (wrong, fix) => {
    const pair = PARTNERS.find(([to]) => to.test(fix));
    if (pair) return pair[1].test(wrong);
    const [, stem, joined] = [...fix.matchAll(/([가-힣])(으?)[시셔셨신실십세]/g)].at(-1) || [];
    if (!stem) return true; // 할머니가 → 할머니께서, 밥 → 진지
    return joined ? wrong.includes(stem) : [...wrong].some((ch) => syllable(ch) !== null && onset(ch) === onset(stem));
};

const onlyAddsRespect = ({ wrong, fix }) => {
    if (bare(fix) === `${bare(wrong)}요`) return !isSlip(wrong); // 보여 → 보여요
    if (!isRespectful(fix) && !addsSiEnding(wrong, fix)) return false;
    if (!sameVerb(wrong, fix) || isRespectful(wrong) || isSlip(wrong) || isPast(wrong) !== isPast(fix)) return false;
    // 할아버지를 → 할아버지께서 fixes the wrong particle, 할머니를 → 할머니께 too
    if (/께서[는도]?$/.test(bare(fix))) return !/(?:을|를|에|에서|에게|한테|로)$/.test(bare(wrong));
    if (/께[는도]?$/.test(bare(fix))) return /(?:한테|에게)[는도]?$/.test(bare(wrong));
    return true;
};

const applyFixes = (text, fixes) => {
    let out = String(text || '');
    for (const { wrong, fix } of fixes) {
        const at = out.indexOf(wrong);
        if (at !== -1) out = out.slice(0, at) + fix + out.slice(at + wrong.length);
    }
    return out;
};

// The reasons were written for a mistake: "you should add -시-" → "you can add".
const asSuggestion = (why) => why
    .replace(/\b(?:should|must|(?:need|have) to)\b(?! not|n't)/g, 'can')
    .replace(/\bneeds to\b/g, 'can')
    .replace(/\bneeds\b/g, 'takes');

// What to show about the learner's writing:
//   mistakes: real ones, corrected: the line with just those fixed,
//   respectful: { text, why[] } when a casual line could show more respect, or null.
export function reviewWriting(sentence, language) {
    const all = usableMistakes(sentence);
    const original = clean(sentence?.original);
    const corrected = clean(sentence?.corrected);
    const respect = language === 'ko' && isCasual(original) && !isRespectful(original) ? all.filter(onlyAddsRespect) : [];
    if (!respect.length) return { mistakes: all, corrected, respectful: null };
    const mistakes = all.filter((m) => !respect.includes(m));
    // A real fix that brings in respect (할아버지를 → 할아버지께서) takes the verb with it
    if (mistakes.some((m) => isRespectful(m.fix))) return { mistakes: all, corrected, respectful: null };
    // The model sometimes gives two options in one fix ("A / B"), and then a
    // corrected line that isn't respectful at all. No good line, no suggestion.
    const text = [corrected, applyFixes(original, all)].find((s) => s !== original && !s.includes('/') && respect.some((m) => s.includes(m.fix)));
    return {
        mistakes,
        corrected: mistakes.length ? applyFixes(original, mistakes) : '',
        respectful: text ? { text, why: respect.map((m) => asSuggestion(m.why)).filter(Boolean) } : null,
    };
}

// The same list for the word build: respect-only fixes are marked soft, so a
// word that isn't wrong is never crossed out.
export function mistakesForBuild(sentence, language) {
    const { mistakes } = reviewWriting(sentence, language);
    return usableMistakes(sentence).map((m) => (mistakes.some((x) => x.wrong === m.wrong && x.fix === m.fix) ? m : { ...m, soft: true }));
}

// Split text into pieces, marking where each part appears. Parts are looked
// for in order, each after the last one found, so the same word twice is
// marked where it was meant. A part that isn't in the text is skipped.
export function markParts(text, parts) {
    const source = String(text || '');
    const spans = [];
    let from = 0;
    for (const part of parts || []) {
        if (!part) continue;
        let at = source.indexOf(part, from);
        if (at === -1) at = source.indexOf(part);
        if (at === -1) continue;
        const end = at + part.length;
        if (spans.some(([s, e]) => at < e && end > s)) continue;
        spans.push([at, end]);
        from = end;
    }
    spans.sort((a, b) => a[0] - b[0]);
    const out = [];
    let pos = 0;
    for (const [s, e] of spans) {
        if (s > pos) out.push({ text: source.slice(pos, s), mark: false });
        out.push({ text: source.slice(s, e), mark: true });
        pos = e;
    }
    if (pos < source.length) out.push({ text: source.slice(pos), mark: false });
    return out;
}

const bare = (s) => String(s || '').replace(/[\s.,!?。、！？…~"'“”「」]+/g, '');

// A natural version the breakdown suggested (analysis.sentence.natural), or
// null when it is missing or says nothing new next to the input and its fix.
export function usableNatural(sentence) {
    const n = sentence?.natural;
    const text = clean(n?.text);
    if (!text) return null;
    if (bare(text) === bare(sentence?.original) || bare(text) === bare(sentence?.corrected)) return null;
    return { text, why: clean(n?.why).replace(/([a-z])_([a-z])/g, '$1 $2') };
}

// Mark the words of `to` that `from` doesn't have, so a reader sees what
// changed. Words are space-separated (Korean); text without spaces (Japanese)
// is compared as one piece and left unmarked.
export function changedWords(from, to) {
    const text = String(to || '');
    const pieces = text.split(/(\s+)/).filter(Boolean);
    if (pieces.length < 2) return [{ text, mark: false }];
    const had = new Set(String(from || '').split(/\s+/).map(bare).filter(Boolean));
    return pieces.map((p) => ({ text: p, mark: !/^\s+$/.test(p) && !had.has(bare(p)) }));
}
