// The web app manifest (/manifest.webmanifest). It's what makes Hanbok
// installable: the name and icon on the home screen, opening full screen
// without browser bars, and the long-press shortcuts. The Play Store app
// (Trusted Web Activity, see android/) is built from this same manifest.
export default function manifest() {
    return {
        id: '/',
        name: 'Hanbok: Learn Korean, Japanese & Chinese',
        short_name: 'Hanbok',
        description: 'Paste any Korean, Japanese or Chinese sentence and get it broken down word by word, with grammar, readings and audio.',
        start_url: '/home?source=pwa',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#ffffff',
        theme_color: '#3D64E8',
        lang: 'en',
        dir: 'ltr',
        categories: ['education', 'productivity'],
        icons: [
            { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: '/icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
            { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            { src: '/icons/monochrome-512.png', sizes: '512x512', type: 'image/png', purpose: 'monochrome' },
        ],
        shortcuts: [
            { name: 'Break down a sentence', short_name: 'Analyze', url: '/analyze?source=pwa-shortcut', icons: [{ src: '/icons/icon-96.png', sizes: '96x96' }] },
            { name: 'Review flashcards', short_name: 'Review', url: '/cards?source=pwa-shortcut', icons: [{ src: '/icons/icon-96.png', sizes: '96x96' }] },
            { name: 'Library', short_name: 'Library', url: '/library?source=pwa-shortcut', icons: [{ src: '/icons/icon-96.png', sizes: '96x96' }] },
            { name: 'Speak', short_name: 'Speak', url: '/speak?source=pwa-shortcut', icons: [{ src: '/icons/icon-96.png', sizes: '96x96' }] },
        ],
        prefer_related_applications: false,
    };
}
