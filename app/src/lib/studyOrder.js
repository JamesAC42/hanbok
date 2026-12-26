// A review reminder email asks about one word and links to the study page with
// ?word=<wordId>. This moves that word's card to the front of the session so
// "Check my answer" opens on it. Returns the same array, reordered in place.
export const putWordFirst = (cards, wordId) => {
    const wanted = Number(wordId);
    if (!wanted || !Array.isArray(cards)) return cards;
    const at = cards.findIndex((c) => c && c.contentType === 'word' && Number(c.contentId) === wanted);
    if (at > 0) cards.unshift(...cards.splice(at, 1));
    return cards;
};
