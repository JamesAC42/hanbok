#!/usr/bin/env python3
"""Cut the site's fonts into small woff2 pieces, the way Google Fonts does.

Why: the full Korean, Japanese and Chinese fonts are 10-25 MB each, and every
page used to download Noto Sans KR whole before anything else, which held up
the hero image (the largest paint) on phones. Each piece here gets a
unicode-range, so the browser fetches only the pieces whose characters are on
the page. Together the pieces cover every character the original font does.

The most used Hangul syllables and kanji (counted from app/src/content) go in
the first piece, so a typical page needs one or two Korean pieces.

Run from the repo root after changing a font or a lot of content:
    pip install fonttools brotli
    python3 scripts/fonts/build-web-fonts.py
It rewrites app/public/fonts/web/, app/src/styles/fonts.scss (Latin faces,
imported by the critical CSS) and app/public/fonts/fonts-cjk.css (CJK faces,
loaded without blocking first paint).
"""
import bisect
import collections
import hashlib
import os
import shutil
import sys
from concurrent.futures import ProcessPoolExecutor

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
APP = os.path.join(ROOT, 'app')
SRC_FONTS = os.path.join(APP, 'public', 'fonts')
OUT_DIR = os.path.join(SRC_FONTS, 'web')
SCSS = os.path.join(APP, 'src', 'styles', 'fonts.scss')
CJK_CSS = os.path.join(SRC_FONTS, 'fonts-cjk.css')
CONTENT = os.path.join(APP, 'src', 'content')

# Critical CSS (fonts.scss, imported from globals.scss) is Latin only, so the
# first paint can use Lilita, Merriweather and Noto Serif plus the Latin UI
# faces. CJK faces go in fonts-cjk.css and are not render-blocking.
LATIN_FAMILIES = {'Merriweather', 'Montserrat', 'Noto Serif', 'Lilita One', 'FunnelSans'}
CJK_FAMILIES = {'Noto Sans KR', 'Noto Serif KR', 'Noto Serif SC', 'Noto Serif JP'}

# Metric-matched local fallback for Merriweather (--font-body). The numbers are
# the Next.js font fallback formula: size-adjust is the Latin average width of
# the source TTF divided by Times New Roman's (unitsPerEm 2048, azAvgWidth from
# the string "aaabcdeeeefghiijklmnnoopqrrssttuvwxyz      "). Ascent, descent and
# line-gap overrides then make the fallback line box equal Merriweather's
# (hhea 984 / -273 / 0 on a 1000-unit em), so font-display: swap does not move
# body text. Regular azAvgWidth 854.3953488372093 is next/font's Times New Roman
# constant and matches Liberation Serif exactly; bold and italic use Liberation
# Serif, the metric-compatible Times clone. This stays in the critical Latin
# CSS. It is not a CJK face and is not written to fonts-cjk.css.
MERRIWEATHER_FALLBACK = """@font-face {
  font-family: 'Merriweather Fallback';
  src: local('Times New Roman'), local('TimesNewRomanPSMT'), local('Liberation Serif'), local('LiberationSerif');
  font-weight: normal;
  font-style: normal;
  size-adjust: 121.97%;
  ascent-override: 80.68%;
  descent-override: 22.38%;
  line-gap-override: 0%;
}

@font-face {
  font-family: 'Merriweather Fallback';
  src: local('Times New Roman Bold'), local('TimesNewRomanPS-BoldMT'), local('Liberation Serif Bold'), local('LiberationSerif-Bold');
  font-weight: bold;
  font-style: normal;
  size-adjust: 116.72%;
  ascent-override: 84.31%;
  descent-override: 23.39%;
  line-gap-override: 0%;
}

@font-face {
  font-family: 'Merriweather Fallback';
  src: local('Times New Roman Italic'), local('TimesNewRomanPS-ItalicMT'), local('Liberation Serif Italic'), local('LiberationSerif-Italic');
  font-weight: normal;
  font-style: italic;
  size-adjust: 115.44%;
  ascent-override: 85.24%;
  descent-override: 23.65%;
  line-gap-override: 0%;
}

@font-face {
  font-family: 'Merriweather Fallback';
  src: local('Times New Roman Bold Italic'), local('TimesNewRomanPS-BoldItalicMT'), local('Liberation Serif Bold Italic'), local('LiberationSerif-BoldItalic');
  font-weight: bold;
  font-style: italic;
  size-adjust: 113.84%;
  ascent-override: 86.44%;
  descent-override: 23.98%;
  line-gap-override: 0%;
}
"""

# Google Fonts' "latin" range: what an English page needs.
LATIN = set(range(0x00, 0x100)) | {0x131, 0x152, 0x153, 0x2BB, 0x2BC, 0x2C6, 0x2DA, 0x2DC, 0x304, 0x308, 0x329,
                                   0x20AC, 0x2122, 0x2191, 0x2193, 0x2212, 0x2215, 0xFEFF, 0xFFFD} | set(range(0x2000, 0x2070))
CJK_MARKS = set(range(0x3000, 0x3040)) | set(range(0xFF00, 0xFFF0))  # CJK punctuation, full-width forms
HANGUL_COMPAT_JAMO = set(range(0x3130, 0x3190))  # ㅋㅋ, ㅠㅠ: common in casual Korean
OLD_HANGUL_JAMO = set(range(0x1100, 0x1200)) | set(range(0xA960, 0xA980)) | set(range(0xD7B0, 0xD800))  # rare, big shaping tables
KANA = set(range(0x3040, 0x3100)) | set(range(0x31F0, 0x3200))


def content_frequency(lo, hi):
    counts = collections.Counter()
    for root, _, files in os.walk(CONTENT):
        for name in files:
            with open(os.path.join(root, name), encoding='utf8', errors='ignore') as fh:
                for ch in fh.read():
                    if lo <= ord(ch) <= hi:
                        counts[ord(ch)] += 1
    return [cp for cp, _ in counts.most_common()]


def chunks(cps, size):
    cps = list(cps)
    return [cps[i:i + size] for i in range(0, len(cps), size)]


# A plan is a list of pieces (name, codepoints, span). span=True writes the
# piece's unicode-range as one first-last range, which keeps the CSS small.
# Pieces are written in plan order, and when unicode-ranges overlap the
# browser uses the LAST matching rule (CSS Fonts 4, "unicode-range"), so a
# plan lists the broad span pieces first and the exact pieces after them.
# A span piece's file leaves out characters a later exact piece owns.

LATIN_GROUPS = [
    ('ext', set(range(0x100, 0x250)) | set(range(0x1E00, 0x1F00)) | set(range(0x2C60, 0x2C80)) | set(range(0xA720, 0xA800))),
    ('greek-cyrillic', set(range(0x370, 0x530)) | set(range(0x1F00, 0x2000))),
    ('symbols', set(range(0x2070, 0x2C00))),  # arrows, shapes, math: one piece, so a stray → stays cheap
]


def latin_plan(cmap):
    """latin, Latin extended, Greek/Cyrillic, symbols, then whatever else the font has."""
    plan, taken = [], set(LATIN)
    for name, group in LATIN_GROUPS:
        plan.append((name, group & cmap, False))
        taken |= group
    rest = sorted(cmap - taken)
    return [(f'x{i}', c, True) for i, c in enumerate(chunks(rest, 1200))] + plan + [('latin', LATIN, False)]


def cjk_plan(cmap, exact, top, block, size):
    """Contiguous span pieces for the bulk, then latin, marks and the most used characters on top.

    block is the main script's range (Hangul syllables, CJK ideographs): small
    pieces there, since pages use it most. The rest (hanja in the Korean
    fonts, symbols) still turns up, e.g. a reviewer named W映月, so it gets
    small pieces too.
    """
    owned = set().union(LATIN, *[m for _, m in exact], top)
    bulk = sorted(cmap - owned)
    main = [cp for cp in bulk if block[0] <= cp <= block[1]]
    rare = [cp for cp in bulk if not block[0] <= cp <= block[1]]
    plan = [(f'r{i}', c, True) for i, c in enumerate(chunks(rare, 400))]
    plan += [(f'x{i}', c, True) for i, c in enumerate(chunks(main, size))]
    plan += [('latin', LATIN, False)] + [(name, m, False) for name, m in exact]
    if top:
        plan.append(('top', top, False))
    return plan


# Ideographs and kana in the Korean fonts: left to the system CJK font. A
# Japanese or Chinese page (or a reviewer named W映月) otherwise pulled 1.5 to
# 2 MB of Korean-style hanja pieces, and Korean glyph shapes are the wrong
# ones for Chinese and Japanese text anyway.
NOT_IN_KOREAN = (set(range(0x3400, 0xA000)) | set(range(0xF900, 0xFB00)) | set(range(0x20000, 0x30000)) | KANA)


def korean_plan(cmap):
    cmap = cmap - NOT_IN_KOREAN
    top = set([cp for cp in content_frequency(0xAC00, 0xD7A3) if cp in cmap][:700])
    return cjk_plan(cmap, [('punct', CJK_MARKS), ('jamo', HANGUL_COMPAT_JAMO), ('oldjamo', OLD_HANGUL_JAMO)], top, (0xAC00, 0xD7A3), 350)


def japanese_plan(cmap):
    top = set([cp for cp in content_frequency(0x4E00, 0x9FFF) if cp in cmap][:500])
    return cjk_plan(cmap, [('punct', CJK_MARKS), ('kana', KANA)], top, (0x4E00, 0x9FFF), 400)


def chinese_plan(cmap):
    # No Chinese content to count, so no "top" piece.
    return cjk_plan(cmap, [('punct', CJK_MARKS)], set(), (0x4E00, 0x9FFF), 500)


# family, weight, style, source file (under public/fonts), slicing plan
FACES = [
    ('Merriweather', 'normal', 'normal', 'Merriweather/Merriweather-Regular.ttf', latin_plan),
    ('Merriweather', 'bold', 'normal', 'Merriweather/Merriweather-Bold.ttf', latin_plan),
    ('Merriweather', 'normal', 'italic', 'Merriweather/Merriweather-Italic.ttf', latin_plan),
    ('Montserrat', '100 900', 'normal', 'Montserrat/Montserrat-VariableFont_wght.ttf', latin_plan),
    ('Noto Sans KR', '100 900', 'normal', 'Noto_Sans_KR/NotoSansKR-VariableFont_wght.ttf', korean_plan),
    ('Noto Serif KR', '100 900', 'normal', 'Noto_Serif_KR/NotoSerifKR-VariableFont_wght.ttf', korean_plan),
    ('Noto Serif SC', '100 900', 'normal', 'Noto_Serif_SC/NotoSerifSC-VariableFont_wght.ttf', chinese_plan),
    ('Noto Serif JP', '100 900', 'normal', 'Noto_Serif_JP/NotoSerifJP-VariableFont_wght.ttf', japanese_plan),
    ('Noto Serif', '100 900', 'normal', 'Noto_Serif/NotoSerif-VariableFont_wdth,wght.ttf', latin_plan),
    ('Lilita One', 'normal', 'normal', 'Lilita_One/LilitaOne-Regular.ttf', latin_plan),
    ('FunnelSans', '100 900', 'normal', 'Funnel_Sans/FunnelSans-VariableFont_wght.ttf', latin_plan),
]


def piece_ranges(pieces):
    """unicode-range text per piece.

    An exact piece lists its own characters. A span piece also claims the
    characters inside its span that a later piece owns (the later rule wins
    for those), which lets a run like U+AC00-B0FF stay one range despite the
    "top" characters taken out of it. It never claims a character the font
    lacks: a browser downloads every piece whose range holds a character on
    the page before it falls back, so that would fetch pieces for nothing.
    """
    out, later = {}, set()
    for name, cps, span in reversed(pieces):
        if span:
            own = set(cps)
            cover = own | {cp for cp in later if cps[0] <= cp <= cps[-1]}
            runs = merge_small_gaps([(lo, hi) for lo, hi in runs_of(cover) if has_any(cps, lo, hi)])
        else:
            runs = runs_of(cps)
        out[name] = ', '.join(f'U+{lo:X}' if lo == hi else f'U+{lo:X}-{hi:X}' for lo, hi in runs)
        later |= set(cps)
    return out


GAP = 96


def merge_small_gaps(runs):
    out = [runs[0]]
    for lo, hi in runs[1:]:
        if lo - out[-1][1] - 1 <= GAP:
            out[-1] = (out[-1][0], hi)
        else:
            out.append((lo, hi))
    return out


def runs_of(cps):
    cps = sorted(cps)
    runs, start, prev = [], cps[0], cps[0]
    for cp in cps[1:]:
        if cp == prev + 1:
            prev = cp
            continue
        runs.append((start, prev))
        start = prev = cp
    runs.append((start, prev))
    return runs


def has_any(sorted_cps, lo, hi):
    i = bisect.bisect_left(sorted_cps, lo)
    return i < len(sorted_cps) and sorted_cps[i] <= hi


def subset(src, cps, dest):
    font = TTFont(src)
    opts = Options()
    opts.flavor = 'woff2'
    opts.hinting = False  # browsers on phones ignore most hinting; it is a big share of the bytes
    opts.name_IDs = ['*']
    opts.notdef_outline = True
    sub = Subsetter(opts)
    sub.populate(unicodes=cps)
    sub.subset(font)
    font.flavor = 'woff2'
    font.save(dest)


def slug(family):
    return family.lower().replace(' ', '-')


def main():
    if os.path.isdir(OUT_DIR):
        shutil.rmtree(OUT_DIR)
    os.makedirs(OUT_DIR)
    latin_rules, cjk_rules = [], []
    total = 0
    for family, weight, style, rel, plan in FACES:
        src = os.path.join(SRC_FONTS, rel)
        cmap = set(TTFont(src, lazy=True).getBestCmap().keys())
        face_dir = os.path.join(OUT_DIR, slug(family))
        os.makedirs(face_dir, exist_ok=True)
        tag = f"{'b' if weight == 'bold' else ''}{'i' if style == 'italic' else ''}"
        pieces = [(name, sorted(set(cps) & cmap), span) for name, cps, span in plan(cmap)]
        pieces = [p for p in pieces if p[1]]
        tmps = [os.path.join(face_dir, f'tmp-{name}{tag}.woff2') for name, _, _ in pieces]
        with ProcessPoolExecutor() as pool:
            list(pool.map(subset, [src] * len(pieces), [cps for _, cps, _ in pieces], tmps))
        ranges = piece_ranges(pieces)
        for (name, cps, span), tmp in zip(pieces, tmps):
            with open(tmp, 'rb') as fh:
                digest = hashlib.sha1(fh.read()).hexdigest()[:8]
            fname = f"{name}{('-' + tag) if tag else ''}.{digest}.woff2"
            os.replace(tmp, os.path.join(face_dir, fname))
            size = os.path.getsize(os.path.join(face_dir, fname))
            total += size
            print(f'{family:14} {weight:8} {style:6} {name:9} {len(cps):6} chars {size // 1024:5} KB', file=sys.stderr)
            block = (
                '@font-face {\n'
                f"  font-family: '{family}';\n"
                f"  src: url('/fonts/web/{slug(family)}/{fname}') format('woff2');\n"
                f'  font-weight: {weight};\n'
                f'  font-style: {style};\n'
                '  font-display: swap;\n'
                f'  unicode-range: {ranges[name]};\n'
                '}'
            )
            if family in LATIN_FAMILIES:
                latin_rules.append(block)
            elif family in CJK_FAMILIES:
                cjk_rules.append(block)
            else:
                raise SystemExit(f'font family {family!r} is neither Latin nor CJK')
    latin_header = (
        '// Generated by scripts/fonts/build-web-fonts.py. Do not edit by hand.\n'
        '// Latin faces for the critical CSS (imported from globals.scss): Lilita One,\n'
        '// Merriweather and Noto Serif, plus the Latin UI faces Montserrat and FunnelSans.\n'
        '// Merriweather Fallback is the metric-matched local face for --font-body.\n'
        '// CJK faces (Noto Sans KR, Noto Serif KR, Noto Serif JP, Noto Serif SC) are\n'
        '// written to public/fonts/fonts-cjk.css and loaded without blocking first paint.\n\n'
    )
    cjk_header = (
        '/* Generated by scripts/fonts/build-web-fonts.py. Do not edit by hand.\n'
        '   Noto Sans KR, Noto Serif KR, Noto Serif JP and Noto Serif SC.\n'
        '   Not part of the critical CSS. font-display: swap, with system CJK fonts\n'
        '   as the fallback until these files finish loading.\n'
        '*/\n\n'
    )
    with open(SCSS, 'w') as fh:
        fh.write(latin_header + MERRIWEATHER_FALLBACK + '\n' + '\n\n'.join(latin_rules) + '\n')
    with open(CJK_CSS, 'w') as fh:
        fh.write(cjk_header + '\n\n'.join(cjk_rules) + '\n')
    print(f'total {total // 1024} KB in {len(latin_rules) + len(cjk_rules)} pieces '
          f'({len(latin_rules)} Latin, {len(cjk_rules)} CJK)', file=sys.stderr)


if __name__ == '__main__':
    main()
