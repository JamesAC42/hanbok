const SupportedLanguages = require('../supported_languages');

const nameOf = (code) => (SupportedLanguages[code] || 'english').replace(/\b\w/g, (c) => c.toUpperCase());
const langOr = (code, fallback) => (SupportedLanguages[code] ? code : fallback);

module.exports = { nameOf, langOr };
