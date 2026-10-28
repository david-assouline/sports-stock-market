#!/usr/bin/env python3
"""Store screenshot boards, in the HockeySync layout: a dark navy page with
faint chart lines, a two-line uppercase title (white, then logo green), one
short gray subtitle, and a light-theme capture in a titanium device frame that
runs off the bottom edge.

Outputs (HTML board + PNG rendered by headless Chrome):
  iphone-69/  iPhone 6.9"  1320x2868
  iphone/     iPhone 6.7"  1284x2778
  ./          Google Play  1080x1920
  tablet/     iPad 13"     2064x2752

Captures are used as-is, never painted over. Phone captures are 1206x2622 in
source/; iPad captures are 2064x2752 in tablet/source/. To refresh the boards,
replace those files (same names) and run: python3 make-boards.py
Custom product page sets (cpp/): python3 make-boards.py cpp
"""
import pathlib
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

GREEN = '#58CF5C'  # BRAND_GREEN in packages/brand/src/tokens.ts (logo green)
SUB = '#C3C9D6'
NAVY_TOP, NAVY_BOTTOM = '#0A1120', '#13213B'

# file, title line 1, title line 2, subtitle, phone capture
BOARDS = [
    ('01-home', 'A new share', 'every day', 'Spin the reel for a random team', 'home.png'),
    ('02-team', 'Back your', 'team', 'Prices follow championship odds', 'team.png'),
    ('03-market', 'Every team', 'one market', 'Football, basketball, hockey and baseball', 'market.png'),
    ('04-ranks', 'Beat your', 'friends', 'Daily, weekly and all-time leaderboards', 'ranks.png'),
    ('05-game', 'Trade up', 'your shares', 'Turn five shares into one rarer team', 'game.png'),
    ('06-invite', 'Bring your', 'crew', 'You each get 25 free shares', 'invite.png'),
]

# Apple rejects screenshots that mention price, and counts "free" as price
# (guideline 2.3.7, Oct 2026). The invite capture says "free shares" in the
# app itself, so the App Store sets leave it out and renumber.
APPLE_BOARDS = ['01-home', '02-team', '03-market', '04-ranks', '05-game']

# App Store custom product pages for the tagline test: each leads with its own
# tagline board, then the regular App Store boards minus the one whose capture
# it reuses. Written to cpp/<page>/iphone-69 and cpp/<page>/iphone.
CUSTOM_PAGES = {
    'wall-street': ('01-tagline', 'Wall Street', 'for sports',
                    'Buy and sell teams as their odds move', 'market.png'),
    'own-your-teams': ('01-tagline', 'Own the teams', 'you believe in',
                       'Back them before everyone else does', 'team.png'),
}

# iPad (App Store only): file, board it borrows its caption from, capture in
# tablet/source/
TABLET = [
    ('01-team', '02-team', 'ipad-team.png'),
    ('02-market', '03-market', 'ipad-market.png'),
    ('03-game', '05-game', 'ipad-game.png'),
]

PHONE_SIZES = {
    'iphone-69': (HERE / 'iphone-69', 1320, 2868),
    'iphone': (HERE / 'iphone', 1284, 2778),
    'play': (HERE, 1080, 1920),
}
PHONE_SRC = (1206, 2622)
TABLET_SIZE = (HERE / 'tablet', 2064, 2752)
TABLET_SRC = (2064, 2752)

# Brushed titanium: dark at the rounded edges, bright highlights just inside.
TITANIUM = ('linear-gradient(90deg,#6E7077 0%,#D9DADE 1.6%,#B9BBC1 4%,#CDCFD3 20%,'
            '#E4E5E8 50%,#CDCFD3 80%,#B9BBC1 96%,#D9DADE 98.4%,#6E7077 100%)')
TITANIUM_V = 'linear-gradient(180deg,#E6E7EA,#A9ABB1 45%,#D3D4D8)'


def page_css(p, w, h, u):
    """Fonts, the navy page and its faint chart-line texture. u = px per unit
    of a 1320-wide board."""
    lines = ''.join(
        f'<line x1="0" y1="{y}" x2="{w}" y2="{y}"/>' for y in range(round(h * .14), h, round(250 * u)))
    pts = [(0, .78), (.12, .74), (.22, .77), (.34, .66), (.46, .69), (.58, .55),
           (.70, .60), (.82, .44), (.92, .48), (1, .36)]
    chart = ' '.join(f'{round(x * w)},{round(y * h)}' for x, y in pts)
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}">'
           f'<g stroke="rgba(255,255,255,.035)" stroke-width="{max(1, round(2 * u))}">{lines}</g>'
           f'<polyline points="{chart}" fill="none" stroke="rgba(88,207,92,.10)" '
           f'stroke-width="{round(5 * u)}" stroke-linejoin="round"/>'
           f'<polyline points="{chart}" fill="none" stroke="rgba(255,255,255,.05)" '
           f'stroke-width="{round(60 * u)}" stroke-linejoin="round" transform="translate(0 {round(140 * u)})"/>'
           '</svg>')
    svg_uri = 'data:image/svg+xml;utf8,' + svg.replace('#', '%23').replace('"', "'")
    return f'''@font-face{{font-family:Onest;src:url({p}fonts/onest-black.ttf);font-weight:900}}
@font-face{{font-family:Onest;src:url({p}fonts/onest-semibold.ttf);font-weight:600}}
*{{box-sizing:border-box}}
html,body{{margin:0;background:{NAVY_TOP};font-family:Onest,sans-serif}}
.board{{width:{w}px;height:{h}px;position:relative;overflow:hidden;
  background:radial-gradient(ellipse 70% 32% at 50% 6%,rgba(70,110,190,.28),rgba(70,110,190,0)),
  linear-gradient(180deg,{NAVY_TOP},{NAVY_BOTTOM})}}
.texture{{position:absolute;inset:0;background:url("{svg_uri}") 0 0/{w}px {h}px no-repeat}}
.beam{{position:absolute;left:-20%;top:-10%;width:140%;height:120%;
  background:linear-gradient(115deg,rgba(255,255,255,0) 38%,rgba(255,255,255,.035) 46%,rgba(255,255,255,0) 56%)}}
h1{{position:absolute;left:0;right:0;margin:0;text-align:center;font-weight:900;text-transform:uppercase;
  line-height:.94;letter-spacing:-.035em;color:#FFFFFF}}
h1 span{{display:block;color:{GREEN}}}
.sub{{position:absolute;left:0;right:0;margin:0;text-align:center;font-weight:600;color:{SUB};letter-spacing:-.01em}}'''


def frame_css(cls, fw, metal, bezel, radius, sw, sh):
    """A titanium device: metal band, black bezel, white screen."""
    return f'''.{cls}{{position:absolute;width:{fw}px;border-radius:{radius}px;padding:{metal}px;background:{TITANIUM};
  box-shadow:inset 0 0 0 {max(1, metal // 6)}px rgba(255,255,255,.35),0 {metal * 3}px {metal * 8}px rgba(0,0,0,.5)}}
.{cls} .bezel{{border-radius:{radius - metal}px;padding:{bezel}px;background:#050608}}
.{cls} .screen{{position:relative;width:{sw}px;height:{sh}px;border-radius:{radius - metal - bezel}px;overflow:hidden;background:#FFFFFF}}
.{cls} .screen>img{{display:block;width:{sw}px;height:{sh}px}}
.btn{{position:absolute;background:{TITANIUM_V};border-radius:{max(2, metal // 3)}px}}'''


def phone_board(name, line1, line2, sub, src, size, p=None):
    out_dir, w, h = PHONE_SIZES[size]
    if p is None:
        p = '' if out_dir == HERE else '../'
    u = w / 1320
    title, title_top = round(156 * u), round(170 * u)
    sub_size, sub_top = round(54 * u), round(498 * u)
    pw = round(w * .84)
    metal, bezel = round(pw * .018), round(pw * .021)
    radius = round(pw * .165)
    sw = pw - 2 * (metal + bezel)
    sh = round(sw * PHONE_SRC[1] / PHONE_SRC[0])
    ptop, pleft = round(690 * u), (w - pw) // 2
    island_w, island_h, island_t = round(sw * .31), round(sw * .092), round(sw * .027)
    bw = round(metal * .9)
    btns = ''.join(
        f'<div class="btn" style="left:{x}px;top:{ptop + round(pw * t)}px;width:{bw}px;height:{round(pw * hh)}px"></div>'
        for x, t, hh in [(pleft - bw + 1, .30, .07), (pleft - bw + 1, .46, .13), (pleft - bw + 1, .63, .13),
                         (pleft + pw - 1, .52, .20)])
    return f'''<!doctype html><html lang="en"><meta charset="utf-8"><title>{name}</title>
<style>
{page_css(p, w, h, u)}
h1{{top:{title_top}px;font-size:{title}px}}
.sub{{top:{sub_top}px;font-size:{sub_size}px}}
{frame_css('phone', pw, metal, bezel, radius, sw, sh)}
.phone{{left:{pleft}px;top:{ptop}px}}
.island{{position:absolute;left:50%;top:{island_t}px;width:{island_w}px;height:{island_h}px;transform:translateX(-50%);background:#000;border-radius:999px;z-index:2}}
</style>
<main class="board"><div class="beam"></div><div class="texture"></div>
<h1>{line1}<span>{line2}</span></h1>
<p class="sub">{sub}</p>
{btns}
<div class="phone"><div class="bezel"><div class="screen"><div class="island"></div><img src="{p}source/{src}" alt="Sporty Stocks app screen"></div></div></div>
</main></html>
'''


def tablet_board(name, line1, line2, sub, src):
    _out, w, h = TABLET_SIZE
    u = w / 2064
    fw = round(w * .84)
    metal, bezel = round(22 * u), round(34 * u)
    radius = round(96 * u)
    sw = fw - 2 * (metal + bezel)
    sh = round(sw * TABLET_SRC[1] / TABLET_SRC[0])
    ftop, fleft = round(700 * u), (w - fw) // 2
    bw = round(metal * .9)
    btns = (f'<div class="btn" style="left:{fleft + fw - round(fw * .14)}px;top:{ftop - bw + 1}px;width:{round(fw * .08)}px;height:{bw}px"></div>'
            f'<div class="btn" style="left:{fleft + fw - 1}px;top:{ftop + round(fw * .08)}px;width:{bw}px;height:{round(fw * .06)}px"></div>'
            f'<div class="btn" style="left:{fleft + fw - 1}px;top:{ftop + round(fw * .15)}px;width:{bw}px;height:{round(fw * .06)}px"></div>')
    return f'''<!doctype html><html lang="en"><meta charset="utf-8"><title>{name}</title>
<style>
{page_css('../', w, h, w / 1320)}
h1{{top:{round(150 * u)}px;font-size:{round(196 * u)}px}}
.sub{{top:{round(548 * u)}px;font-size:{round(66 * u)}px}}
{frame_css('tablet', fw, metal, bezel, radius, sw, sh)}
.tablet{{left:{fleft}px;top:{ftop}px}}
</style>
<main class="board"><div class="beam"></div><div class="texture"></div>
<h1>{line1}<span>{line2}</span></h1>
<p class="sub">{sub}</p>
{btns}
<div class="tablet"><div class="bezel"><div class="screen"><img src="source/{src}" alt="Sporty Stocks iPad screen"></div></div></div>
</main></html>
'''


def render(html, png, w, h):
    subprocess.run(
        [CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars',
         f'--window-size={w},{h}', '--force-device-scale-factor=1',
         f'--screenshot={png}', html.as_uri()],
        check=True, capture_output=True,
    )
    print(png.relative_to(HERE))


def custom_pages():
    apple = [b for b in BOARDS if b[0] in APPLE_BOARDS]
    for page, lead in CUSTOM_PAGES.items():
        rest = [b for b in apple if b[4] != lead[4]]
        boards = [lead] + [(f'{i:02d}-{b[0][3:]}', *b[1:]) for i, b in enumerate(rest, 2)]
        for size in ('iphone-69', 'iphone'):
            _dir, w, h = PHONE_SIZES[size]
            out_dir = HERE / 'cpp' / page / size
            out_dir.mkdir(parents=True, exist_ok=True)
            for name, *caption in boards:
                html = out_dir / f'{name}.html'
                html.write_text(phone_board(name, *caption, size, p='../../../'))
                render(html, out_dir / f'{name}.png', w, h)


def main():
    if sys.argv[1:] == ['cpp']:
        custom_pages()
        return
    for size, (out_dir, w, h) in PHONE_SIZES.items():
        out_dir.mkdir(exist_ok=True)
        boards = BOARDS
        if size != 'play':
            boards = [(f'{i:02d}-{b[0][3:]}', *b[1:])
                      for i, b in enumerate((b for b in BOARDS if b[0] in APPLE_BOARDS), 1)]
        for name, *rest in boards:
            html = out_dir / f'{name}.html'
            html.write_text(phone_board(name, *rest, size))
            render(html, out_dir / f'{name}.png', w, h)
    captions = {name: rest[:3] for name, *rest in BOARDS}
    out_dir, w, h = TABLET_SIZE
    for name, caption_from, src in TABLET:
        html = out_dir / f'{name}.html'
        html.write_text(tablet_board(name, *captions[caption_from], src))
        render(html, out_dir / f'{name}.png', w, h)


if __name__ == '__main__':
    main()
