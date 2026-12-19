import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';

// A 1200x630 "word card" for phrase and how-to-say pages: the Korean in big
// type, the romanization, what it means, and the magpie. Used as the page's
// og:image and shown in the page body, so Google has a real image for the
// search result thumbnail and Google Images.
export const WORD_CARD_SIZE = { width: 1200, height: 630 };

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
    }));
    return assetsPromise;
};

const wordSize = (text) => {
    const n = Array.from(text).length;
    if (n <= 3) return 170;
    if (n <= 5) return 140;
    if (n <= 8) return 120;
    if (n <= 12) return 88;
    return 64;
};

const clip = (text, n) => (Array.from(text).length > n ? `${Array.from(text).slice(0, n - 1).join('')}…` : text);

export async function wordCard({ eyebrow, word, roman, meaning }) {
    const { fonts, magpie } = await loadAssets();
    const ko = clip(word, 18);
    return new ImageResponse(
        (
            <div style={{ width: '100%', height: '100%', display: 'flex', background: '#3D64E8', padding: 28 }}>
                <div style={{
                    flex: 1, display: 'flex', flexDirection: 'column', background: '#ffffff',
                    borderRadius: 32, padding: 48, boxShadow: '0 8px 0 #2645B8',
                }}>
                    <div style={{ display: 'flex' }}>
                        <div style={{
                            display: 'flex', background: '#E2F6F3', color: '#0B8C80', borderRadius: 99,
                            paddingTop: 8, paddingBottom: 8, paddingLeft: 20, paddingRight: 20,
                            fontFamily: 'Montserrat', fontSize: 22, letterSpacing: 2,
                        }}>
                            {eyebrow}
                        </div>
                    </div>
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', paddingRight: 250 }}>
                        <div style={{ display: 'flex', fontFamily: 'Noto Sans KR', fontSize: wordSize(ko), lineHeight: 1.1, color: '#141833' }}>
                            {ko}
                        </div>
                        <div style={{ display: 'flex', marginTop: 10, fontFamily: 'Montserrat', fontSize: 40, color: '#5B6080' }}>
                            {clip(roman, 34)}
                        </div>
                        <div style={{ display: 'flex', marginTop: 18, fontFamily: 'Lilita One', fontSize: 46, color: '#E8A10C' }}>
                            {clip(meaning, 44)}
                        </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 16 }}>
                        <span style={{ fontFamily: 'Lilita One', fontSize: 48, color: '#3D64E8' }}>Hanbok</span>
                        <span style={{ fontFamily: 'Montserrat', fontSize: 24, color: '#8A8FA8' }}>hanbokstudy.com</span>
                    </div>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={magpie} width={240} height={271} style={{ position: 'absolute', right: 70, top: 170 }} alt="" />
            </div>
        ),
        { ...WORD_CARD_SIZE, fonts },
    );
}
