import { Children, isValidElement } from 'react';
import Example from '@/components/learn/Example';
import { HERO_EXAMPLES } from '@/content/learn/heroExamples';
import { romanizeLine } from '@/lib/lyricRomanize';

const PUNCT = /[\p{P}\p{S}]/gu;
const wordText = (w) => w.parts.map((p) => p.t).join('');
const bare = (text) => text.replace(PUNCT, '').replace(/\s+/g, ' ').trim();

const findExamples = (node, out = []) => {
    Children.forEach(node, (el) => {
        if (!isValidElement(el)) return;
        if (el.type === Example) out.push(el.props);
        else findExamples(el.props.children, out);
    });
    return out;
};

// <LiveDemo> presets for a lesson, built from the sentences in its body.
// null for a lesson with no picks (none yet, or not Korean).
export function heroPresets(slug, Body) {
    const picks = HERO_EXAMPLES[slug];
    if (!picks) return null;
    const examples = findExamples(Body());
    return picks.map(([label, sentence, ko, text, glosses = {}], i) => {
        const ex = examples.find((e) => bare(e.words.map(wordText).join(' ')) === sentence);
        if (!ex) throw new Error(`heroExamples: "${sentence}" is not an <Example> in ${slug}`);
        return {
            key: `lesson${i + 1}`,
            label,
            sentence: ex.words.map(wordText).join(' '),
            en: ex.translation,
            words: ex.words.map((w) => ({ ...w, gloss: glosses[bare(wordText(w))] || w.gloss, r: romanizeLine(bare(wordText(w))) })),
            note: { ko, text },
        };
    });
}
