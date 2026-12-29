// Horang writes interactive parts (llm/prompt_tutor_parts.js) only for pages
// that say they can draw them, so a tab opened before a deploy still gets
// plain Markdown. TUTOR_PARTS=false turns them off everywhere.
const wantsParts = (asked) => asked === true && process.env.TUTOR_PARTS === 'true';

module.exports = { wantsParts };
