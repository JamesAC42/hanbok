// Marks sentences that at least 2 other breakdowns share the text of: our
// examples, phrase pages and daily lines, not something a learner found. The
// text itself is dropped here, so it can't reach the snapshot.
const COMMON_TEXT_OTHERS = 2;
const markCommon = (sentences, counts) => {
    const total = new Map();
    const own = new Map();
    for (const { _id, n } of counts) {
        total.set(_id.text, (total.get(_id.text) || 0) + n);
        own.set(`${_id.userId}\n${_id.text}`, n);
    }
    return sentences.map(({ text, ...row }) => ({
        ...row,
        common: (total.get(text) || 0) - (own.get(`${row.userId}\n${text}`) || 0) >= COMMON_TEXT_OTHERS,
    }));
};

module.exports = { markCommon };
