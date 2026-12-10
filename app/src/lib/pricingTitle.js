// Full tab title for /pricing. The layout title is "Hanbok pricing" and the
// root template adds " | Hanbok". document.title does not go through that
// template, so English has to set the whole string or hydration drops the suffix.
export const PRICING_METADATA_TITLE = 'Hanbok pricing | Hanbok';

// English, and any UI language that still falls back to English, keep the
// metadata title Google indexes. A locale with its own pricing.pageTitle
// replaces the tab title.
export function pricingTabTitle(nativeLanguage, resources) {
    if (nativeLanguage && nativeLanguage !== 'en') {
        const own = resources[nativeLanguage]?.pricing?.pageTitle;
        if (own && own !== PRICING_METADATA_TITLE) return own;
    }
    return PRICING_METADATA_TITLE;
}
