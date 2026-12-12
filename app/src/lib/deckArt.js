// Spot illustration for a flashcard deck, by its language.
export function deckArt(language) {
    if (language === 'ko') return '/images/topics/deck-ko.webp';
    if (language === 'ja') return '/images/topics/deck-ja.webp';
    if (language === 'zh' || language === 'zh-TW') return '/images/topics/deck-zh.webp';
    return '/images/topics/deck-other.webp';
}
