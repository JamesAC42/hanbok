import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { getPublicLyric, languageName } from '@/lib/seo';
import { clip } from '@/lib/share';
import { lyricShareCard } from '@/lib/structuredData';

// The card a song link unfurls into: title, artist, and the magpie.
// A missing or unpublished lyric (getPublicLyric returns null) uses the
// generic card. This route must not throw and must not read draft lyrics.
export const alt = 'Song lyrics on Hanbok';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const revalidate = 300;

const PUBLIC = join(process.cwd(), 'public');
let assetsPromise;
const loadAssets = () => {
    assetsPromise ??= Promise.all([
        readFile(join(PUBLIC, 'fonts/Noto_Sans_KR/static/NotoSansKR-Bold.ttf')),
        readFile(join(PUBLIC, 'fonts/Montserrat/static/Montserrat-ExtraBold.ttf')),
        readFile(join(PUBLIC, 'fonts/Lilita_One/LilitaOne-Regular.ttf')),
        readFile(join(PUBLIC, 'images/mascot/magpie-wave.png')),
    ]).then(([noto, montserrat, lilita, magpie]) => ({
        fonts: [
            { name: 'Lilita One', data: lilita, weight: 400, style: 'normal' },
            { name: 'Montserrat', data: montserrat, weight: 800, style: 'normal' },
            { name: 'Noto Sans KR', data: noto, weight: 700, style: 'normal' },
        ],
        magpie: `data:image/png;base64,${magpie.toString('base64')}`,
    })).catch((err) => {
        assetsPromise = null;
        console.error('Lyric share card assets failed:', err?.message || err);
        return { fonts: [], magpie: null };
    });
    return assetsPromise;
};

// Noto Sans KR covers Hangul and Latin. Japanese and Chinese titles need a
// static face; the site's CJK files are variable fonts, which Satori can't read.
const CJK_FAMILY = {
    ja: 'Noto Sans JP',
    zh: 'Noto Sans SC',
    'zh-TW': 'Noto Sans TC',
};

const loadCjkFont = async (language, text) => {
    const family = CJK_FAMILY[language];
    if (!family || !/[^\u0000-\u024F]/.test(text)) return null;
    try {
        const cssUrl = `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, '+')}:wght@700&text=${encodeURIComponent(text)}`;
        const css = await (await fetch(cssUrl, { signal: AbortSignal.timeout(3000) })).text();
        const fontUrl = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
        if (!fontUrl) return null;
        const res = await fetch(fontUrl, { signal: AbortSignal.timeout(3000) });
        if (!res.ok) return null;
        return { name: family, data: await res.arrayBuffer(), weight: 700, style: 'normal' };
    } catch (err) {
        console.error('CJK font fetch for lyric share card failed:', err?.message || err);
        return null;
    }
};

const titleSize = (text) => {
    const n = Array.from(text).length;
    if (n <= 16) return 84;
    if (n <= 28) return 68;
    if (n <= 48) return 52;
    return 42;
};

const fallbackCard = () => new ImageResponse(
    (
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#3D64E8' }}>
            <div style={{ display: 'flex', fontSize: 72, color: '#ffffff' }}>Hanbok</div>
        </div>
    ),
    { ...size },
);

export default async function Image({ params }) {
    try {
        const { lyricId } = await params;
        let lyric = null;
        try {
            lyric = await getPublicLyric(lyricId);
        } catch (err) {
            console.error('Lyric share card lookup failed:', err?.message || err);
        }
        const card = lyricShareCard(lyric, lyric ? languageName(lyric.language) : '');
        const title = clip(card.title, 80);
        const artist = card.artist ? clip(card.artist, 60) : '';
        const [{ fonts, magpie }, cjkFont] = await Promise.all([
            loadAssets(),
            lyric ? loadCjkFont(lyric.language, `${title} ${artist}`) : null,
        ]);
        const titleFont = cjkFont?.name || (fonts.length ? 'Noto Sans KR' : undefined);
        const allFonts = cjkFont ? [...fonts, cjkFont] : fonts;

        return new ImageResponse(
            (
                <div style={{ width: '100%', height: '100%', display: 'flex', background: '#3D64E8', padding: 28 }}>
                    <div style={{
                        flex: 1, display: 'flex', flexDirection: 'column', background: '#ffffff',
                        borderRadius: 32, padding: 48, boxShadow: '0 8px 0 #2645B8',
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center' }}>
                            <div style={{
                                display: 'flex', background: '#E2F6F3', color: '#0B8C80', borderRadius: 99,
                                paddingTop: 8, paddingBottom: 8, paddingLeft: 20, paddingRight: 20,
                                fontFamily: 'Montserrat', fontSize: 22, letterSpacing: 2,
                            }}>
                                {card.eyebrow}
                            </div>
                        </div>

                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', paddingRight: 250 }}>
                            <div style={{
                                display: 'flex', fontFamily: titleFont, fontSize: titleSize(title),
                                lineHeight: 1.2, color: '#141833',
                            }}>
                                {title}
                            </div>
                            {artist ? (
                                <div style={{
                                    display: 'flex', marginTop: 18, fontFamily: titleFont, fontSize: 36,
                                    lineHeight: 1.3, color: '#5B6080',
                                }}>
                                    {artist}
                                </div>
                            ) : null}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <div style={{ display: 'flex', alignItems: 'baseline', gap: 16 }}>
                                <span style={{ fontFamily: 'Lilita One', fontSize: 52, color: '#3D64E8' }}>Hanbok</span>
                                <span style={{ fontFamily: 'Montserrat', fontSize: 24, color: '#8A8FA8' }}>hanbokstudy.com</span>
                            </div>
                            <div style={{
                                display: 'flex', background: '#3D64E8', color: '#ffffff', borderRadius: 14,
                                paddingTop: 12, paddingBottom: 12, paddingLeft: 26, paddingRight: 26,
                                fontFamily: 'Montserrat', fontSize: 24, letterSpacing: 1,
                                boxShadow: '0 4px 0 #2645B8',
                            }}>
                                READ THE LYRICS →
                            </div>
                        </div>
                    </div>
                    {magpie ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={magpie} width={240} height={271} style={{ position: 'absolute', right: 70, top: 150 }} alt="" />
                    ) : null}
                </div>
            ),
            { ...size, ...(allFonts.length ? { fonts: allFonts } : {}) },
        );
    } catch (err) {
        console.error('Lyric share card failed:', err?.message || err);
        return fallbackCard();
    }
}
