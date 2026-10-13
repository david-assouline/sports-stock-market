#!/usr/bin/env python3
"""Store screenshot boards. Writes one HTML board per screen for Google Play
(1080x1920, this folder), iPhone 6.7" (1284x2778, iphone/) and iPad 13"
(2064x2752, tablet/), then renders each to PNG with headless Chrome.

Phone boards put a real simulator capture (1206x2622, source/) inside a drawn
iPhone frame on a brand-colored page, with a headline and one floating
callout. Captures predate some copy and reward changes, so each board lists
patches drawn over the capture (positions in source pixels): mock P&L on Home,
gift chips instead of coin rewards, the 25-share invite line, a trending price
above the 0.50 floor and real-looking usernames on Ranks.
Run: python3 make-boards.py
"""
import pathlib
import subprocess

HERE = pathlib.Path(__file__).resolve().parent
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
SRC_W, SRC_H = 1206, 2622

INK, TEXT2, TEXT3 = '#0C0E14', '#3B404C', '#5D6270'
SURFACE, GAIN, LOSS, TROPHY = '#F2F3F6', '#1A7F36', '#C2410C', '#FFD23F'

GIFT_SVG = (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" '
    'stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="4" rx="1"/>'
    '<path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/>'
    '<path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/></svg>'
)
COIN = '<img class="coin" src="{p}source/coin-green.svg" alt="">'


# Mock P&L lines for Home: (center y in source, amount, percent, gain?)
HOME_MOCK = [
    (693, '12.60', '+9.20%', True),
    (880, '21.20', '+18.40%', True),
    (1065, '9.00', '+10.86%', True),
    (1250, '3.30', '−4.33%', False),
    (1437, '6.44', '+16.37%', True),
]


def patch(x, y, w, h, body='', bg='#FFFFFF', style=''):
    """A box drawn over the capture in source pixels. bg is a color, or
    (file, sx, sy) to copy a clean region of a capture as the background."""
    if isinstance(bg, tuple):
        f, sx, sy = bg
        fill = f'background:url({{p}}source/{f}) {-sx}px {-sy}px/{SRC_W}px {SRC_H}px'
    else:
        fill = f'background:{bg}'
    return (f'<div class="patch" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;'
            f'{fill};{style}">{body}</div>')


def gift_chip(y, shares):
    """Unclaimed challenge reward: trophy chip with a gift and ×N (game-progress.tsx)."""
    return (patch(880, y - 4, 220, 80, bg=SURFACE)
            + f'<div class="gift" style="top:{y}px">{GIFT_SVG}<span>×{shares}</span></div>')


def home_patches():
    # Recomposed below: content from source y 470 sits at 210, so shift -260.
    out = []
    for y, amount, pct, gain in HOME_MOCK:
        color = GAIN if gain else LOSS
        sign = '+' if gain else '−'
        out.append(
            f'<div class="mock" style="top:{y - 260 - 32}px;color:{color}">'
            f'<span>{sign}{COIN}{amount}</span><span>({pct})</span></div>')
    out += [gift_chip(y - 260, n) for y, n in [(1749, 3), (1920, 2), (2091, 4)]]
    return ''.join(out)


def game_patches():
    return (patch(100, 875, 1000, 66, bg=SURFACE,
                  body='<span class="cap">Open each day to discover a free team share.</span>')
            + ''.join(gift_chip(y, n) for y, n in [(1365, 3), (1614, 2), (1863, 4)]))


def invite_patches():
    return patch(60, 550, 1100, 150, body=(
        '<span class="sub">You each get a gift of 25 shares of a random<br>'
        'team after their first trade.</span>'))


def market_patches():
    # Orioles card: clean card area to the right of the price as background.
    return patch(150, 1030, 160, 66, bg=('market.png', 400, 1030),
                 body='<span class="price">0.86</span>')


def team_patches():
    # Turn the week into a gain: 1.53 -> 1.70 (+11.11%), plateau runs to today.
    return (
        patch(175, 335, 320, 135, bg=('team.png', 600, 335),
              body='<span class="hero">1.70</span>')
        + patch(80, 545, 250, 50, bg='#FFFFFF',
                body=f'<span class="badge" style="color:{GAIN}">▲ +11.11%</span>')
        + patch(870, 885, 108, 50, bg=('team.png', 600, 885))
        + patch(978, 885, 22, 50, bg=('team.png', 950, 885))
        + patch(885, 930, 115, 320, bg=('team.png', 500, 930))
        + '<div class="patch" style="left:965px;top:897px;width:26px;height:26px;'
          'border-radius:50%;background:#552583"></div>')


def ranks_patches():
    rows = [
        (1545, 4, 'mapleleafs_mo', '+8.39%'),
        (1690, 5, 'hoopsdad', '+6.00%'),
        (1834, 6, 'gridiron_gal', '+4.12%'),
        (1978, 7, '561JayT', '+3.57%'),
        (2122, 8, 'Acen55', '+2.80%'),
        (2267, 9, 'puckluck', '+1.94%'),
        (2555, 10, 'Alandmark', '+1.20%'),
    ]
    return ''.join(patch(
        60, y - 46, 1090, 92, body=(
            f'<span class="rk">{rank}</span><span class="nm">{name}</span>'
            f'<span class="pc">{pct}</span>'), style='display:flex;align-items:center')
        for y, rank, name, pct in rows)


def callout(kind, p):
    coin = COIN.format(p=p)
    if kind == 'home':
        return ('<div class="label">Cowboys · 40 shares</div>'
                f'<div class="big" style="color:{GAIN}">+18.40%</div>')
    if kind == 'team':
        return ('<div class="label">If they win it all</div>'
                f'<div class="big">{coin}100<small> a share</small></div>')
    if kind == 'game':
        return (f'<div class="row"><span class="giftbig">{GIFT_SVG}</span>'
                '<div><div class="label">Weekly challenge done</div>'
                '<div class="big">×3 gifts</div></div></div>')
    return (f'<div class="row"><span class="giftbig">{GIFT_SVG}</span>'
            '<div><div class="label">You and your friend</div>'
            '<div class="big">25 shares each</div></div></div>')


BOARDS = [
    # file, headline, source, page bg, text color, callout, callout side, callout y (0-1 of phone)
    ('01-home', 'Your teams.<br>Your portfolio.', 'home.png', INK, '#FFFFFF', 'home', 'right', .775),
    ('02-team', 'Buy shares.<br>Back your teams.', 'team.png', '#552583', '#FFFFFF', 'team', 'left', .38),
    ('03-market', 'The stock market game<br>for sports fans.', 'market.png', '#005A9C', '#FFFFFF', None, None, 0),
    ('04-ranks', 'Your picks.<br>Your bragging rights.', 'ranks.png', SURFACE, INK, None, None, 0),
    ('05-game', 'Keep the streak.<br>Unlock free shares.', 'game.png', TROPHY, INK, 'game', 'right', .37),
    ('06-invite', 'Better with<br>friends.', 'invite.png', INK, '#FFFFFF', 'invite', 'left', .38),
]

PATCHES = {
    '01-home': home_patches, '05-game': game_patches, '06-invite': invite_patches,
    '03-market': market_patches, '02-team': team_patches, '04-ranks': ranks_patches,
}

SIZES = {
    # out dir, board w, board h, h1 top, h1 size, phone width, phone top
    'play': (HERE, 1080, 1920, 88, 84, 760, 330),
    'iphone': (HERE / 'iphone', 1284, 2778, 150, 116, 1010, 560),
}


def screen(name, src, p):
    """The capture, in source pixels. Home is recomposed: a clean status bar
    (from market.png), its content scrolled to Your teams, and the tab bar."""
    patches = PATCHES.get(name, lambda: '')().replace('{p}', p)
    if name == '01-home':
        img = (f'<div class="slice" style="top:0;height:150px;background:url({p}source/market.png) 0 0/{SRC_W}px {SRC_H}px"></div>'
               f'<div class="slice" style="top:210px;height:1810px;background:url({p}source/home.png) 0 -470px/{SRC_W}px {SRC_H}px"></div>'
               f'<div class="slice" style="top:2280px;height:342px;background:url({p}source/home.png) 0 -2280px/{SRC_W}px {SRC_H}px"></div>')
    else:
        img = f'<img src="{p}source/{src}" alt="Sporty Stocks app screen">'
    return f'<div class="shot">{img}{patches}</div>'


def board(name, headline, src, bg, fg, kind, side, cy, size):
    out_dir, w, h, h1_top, h1_size, pw, ptop = SIZES[size]
    p = '' if out_dir == HERE else '../'
    bezel = round(pw * 0.032)
    sw = pw - 2 * bezel
    scale = sw / SRC_W
    sh = round(SRC_H * scale)
    ph = sh + 2 * bezel
    pleft = (w - pw) // 2
    u = pw / 1000  # callout unit
    c_top = ptop + round(ph * cy)
    c_x = f'left:{pleft - round(70 * u)}px' if side == 'left' else f'right:{pleft - round(70 * u)}px'
    tilt = -3 if side == 'left' else 3
    return f'''<!doctype html><html lang="en"><meta charset="utf-8"><title>{name}</title>
<style>
@font-face{{font-family:Onest;src:url({p}fonts/onest-bold.ttf);font-weight:700}}
@font-face{{font-family:Onest;src:url({p}fonts/onest-semibold.ttf);font-weight:600}}
@font-face{{font-family:Onest;src:url({p}fonts/onest-regular.ttf);font-weight:400}}
*{{box-sizing:border-box}}
html,body{{margin:0;background:{bg};font-family:Onest,sans-serif;font-variant-numeric:tabular-nums}}
.board{{width:{w}px;height:{h}px;position:relative;overflow:hidden;background:{bg}}}
.glow{{position:absolute;left:50%;top:{ptop + ph * .35}px;width:{pw * 1.5}px;height:{pw * 1.5}px;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(closest-side,rgba(255,255,255,{.10 if fg == '#FFFFFF' else .55}),rgba(255,255,255,0))}}
h1{{position:absolute;left:0;right:0;top:{h1_top}px;margin:0;text-align:center;color:{fg};font-size:{h1_size}px;line-height:1.04;letter-spacing:{-h1_size * 0.045}px;font-weight:700}}
.phone{{position:absolute;left:{pleft}px;top:{ptop}px;width:{pw}px;height:{ph}px;padding:{bezel}px;border-radius:{round(pw * .16)}px;background:#0B0C10;
  box-shadow:0 0 0 {max(3, round(pw * .007))}px #4A4E58,0 0 0 {max(4, round(pw * .010))}px #1C1E24,0 {round(60 * u)}px {round(120 * u)}px rgba(0,0,0,.38)}}
.btn{{position:absolute;width:{round(9 * u)}px;background:#3A3D46;border-radius:{round(4 * u)}px}}
.screen{{position:relative;width:{sw}px;height:{sh}px;border-radius:{round(pw * .13)}px;overflow:hidden;background:#FFFFFF}}
.island{{position:absolute;left:50%;top:{round(sw * .028)}px;width:{round(sw * .31)}px;height:{round(sw * .09)}px;transform:translateX(-50%);background:#000;border-radius:999px;z-index:2}}
.shot{{position:absolute;left:0;top:0;width:{SRC_W}px;height:{SRC_H}px;transform:scale({scale});transform-origin:0 0;background:#FFFFFF}}
.shot>img{{display:block;width:{SRC_W}px;height:{SRC_H}px}}
.slice{{position:absolute;left:0;width:{SRC_W}px}}
.patch{{position:absolute}}
.coin{{height:.8em;width:auto;vertical-align:-.08em;margin:0 .06em}}
.mock{{position:absolute;right:66px;height:64px;padding-left:40px;display:flex;align-items:center;gap:16px;background:#FFFFFF;font-size:40px}}
.gift{{position:absolute;right:115px;height:72px;padding:0 28px;display:flex;align-items:center;gap:12px;background:{TROPHY};border-radius:24px;color:{INK};font-size:40px;font-weight:700}}
.gift svg{{width:40px;height:40px}}
.cap{{position:absolute;left:14px;top:8px;font-size:38px;color:{TEXT3}}}
.sub{{position:absolute;left:6px;top:4px;font-size:44px;line-height:75px;color:{TEXT2}}}
.price{{position:absolute;left:2px;top:0;font-size:66px;line-height:66px;font-weight:700;color:#FFFFFF;letter-spacing:1px}}
.hero{{position:absolute;left:8px;top:-8px;font-size:150px;line-height:150px;font-weight:700;color:#FFFFFF;letter-spacing:-2px}}
.badge{{position:absolute;left:4px;top:2px;font-family:'Martian Mono',monospace;font-size:41px;line-height:46px}}
.rk{{width:139px;padding-left:6px;font-size:40px;color:{TEXT3}}}
.nm{{flex:1;font-size:46px;font-weight:700;color:{INK}}}
.pc{{font-size:44px;font-weight:600;color:{GAIN};padding-right:10px}}
.callout{{position:absolute;{c_x};top:{c_top}px;transform:rotate({tilt}deg);background:#FFFFFF;color:{INK};border-radius:{round(36 * u)}px;padding:{round(30 * u)}px {round(40 * u)}px;
  box-shadow:0 {round(24 * u)}px {round(60 * u)}px rgba(12,14,20,.28),0 0 0 1px rgba(12,14,20,.05)}}
.callout .label{{font-size:{round(30 * u)}px;font-weight:600;color:{TEXT3}}}
.callout .big{{font-size:{round(64 * u)}px;font-weight:700;letter-spacing:{-1.5 * u}px;line-height:1.1;margin-top:{round(6 * u)}px}}
.callout .big small{{font-size:{round(32 * u)}px;font-weight:600;color:{TEXT3};letter-spacing:0}}
.callout .row{{display:flex;align-items:center;gap:{round(26 * u)}px}}
.giftbig{{display:flex;align-items:center;justify-content:center;width:{round(104 * u)}px;height:{round(104 * u)}px;border-radius:{round(28 * u)}px;background:{TROPHY};color:{INK}}}
.giftbig svg{{width:{round(58 * u)}px;height:{round(58 * u)}px}}
</style>
<link href="https://fonts.googleapis.com/css2?family=Martian+Mono:wght@400&amp;display=swap" rel="stylesheet">
<main class="board"><div class="glow"></div><h1>{headline}</h1>
<div class="phone">
<div class="btn" style="left:{-round(9 * u)}px;top:{round(ph * .14)}px;height:{round(ph * .04)}px"></div>
<div class="btn" style="left:{-round(9 * u)}px;top:{round(ph * .21)}px;height:{round(ph * .07)}px"></div>
<div class="btn" style="left:{-round(9 * u)}px;top:{round(ph * .30)}px;height:{round(ph * .07)}px"></div>
<div class="btn" style="right:{-round(9 * u)}px;top:{round(ph * .24)}px;height:{round(ph * .11)}px"></div>
<div class="screen"><div class="island"></div>{screen(name, src, p)}</div></div>
{f'<div class="callout">{callout(kind, p)}</div>' if kind else ''}
</main></html>
'''


# iPad 13" (2064x2752): full iPad capture framed under the headline.
TABLET = [
    ('01-home', 'Your teams.<br>Your portfolio.', 'ipad-home.png'),
    ('02-team', 'Buy shares.<br>Back your teams.', 'ipad-team.png'),
    ('03-market', 'The stock market<br>game for sports fans.', 'ipad-market.png'),
    ('04-game', 'Keep the streak.<br>Earn your coins.', 'ipad-game.png'),
]
TABLET_MOCK_Y = [1508, 1632, 1756, 1880, 2004]


def tablet_board(name, headline, src):
    overlay = ''
    if name == '01-home':
        rows = []
        for y, (_old_y, amount, pct, gain) in zip(TABLET_MOCK_Y, HOME_MOCK):
            color = '#1A7F36' if gain else '#C2410C'
            sign = '+' if gain else '−'
            rows.append(
                f'<div class="mock" style="top:{y - 21}px">'
                f'<span style="color:{color}">{sign}<img src="source/coin-green.svg" alt="">{amount}</span>'
                f'<span style="color:{color}">({pct})</span></div>'
            )
        # Unrealized in the Performance card = sum of the mock moves above.
        rows.append(
            '<div class="perf" style="top:932px;height:54px;font-size:44px;font-weight:700;color:#1A7F36">'
            '+<img src="source/coin-green.svg" alt="">45.94</div>'
            '<div class="perf" style="top:994px;height:32px;font-size:25px;font-family:Martian Mono,monospace;color:#1A7F36">+9.25%</div>'
        )
        overlay = ''.join(rows)
    return f'''<!doctype html><html lang="en"><meta charset="utf-8"><title>{name}</title>
<style>
@font-face{{font-family:Onest;src:url(../fonts/onest-bold.ttf);font-weight:700}}
@font-face{{font-family:Onest;src:url(../fonts/onest-semibold.ttf);font-weight:600}}
@font-face{{font-family:Onest;src:url(../fonts/onest-regular.ttf);font-weight:400}}
*{{box-sizing:border-box}}
html,body{{margin:0;background:#F2F3F6;color:#0C0E14;font-family:Onest,sans-serif}}
.board{{width:2064px;height:2752px;position:relative;overflow:hidden;background:#F2F3F6}}
.brand{{position:absolute;left:120px;top:60px;font-size:40px;font-weight:600;color:#5D6270}}
h1{{position:absolute;left:120px;top:140px;margin:0;font-size:122px;line-height:1.06;letter-spacing:-5px;font-weight:700}}
.frame{{position:absolute;left:198px;top:460px;width:1668px;height:2224px;border-radius:32px;overflow:hidden;background:#FFFFFF;box-shadow:0 0 0 2px #E2E4EA}}
.shot{{position:absolute;left:0;top:0;width:2064px;height:2752px;transform:scale({1668 / 2064});transform-origin:0 0}}
.shot>img{{display:block;width:2064px;height:2752px}}
.mock{{position:absolute;right:43px;height:42px;padding-left:28px;display:flex;align-items:center;gap:11px;background:#FFFFFF;font-size:26px;font-weight:400;font-variant-numeric:tabular-nums}}
.mock img{{height:.8em;width:auto;vertical-align:-.08em;margin:0 .06em}}
.perf{{position:absolute;left:74px;width:340px;display:flex;align-items:center;background:#F2F3F6;font-variant-numeric:tabular-nums}}
.perf img{{height:.8em;width:auto;margin:0 .06em}}
</style>
<link href="https://fonts.googleapis.com/css2?family=Martian+Mono:wght@400&amp;display=swap" rel="stylesheet">
<main class="board"><div class="brand">Sporty Stocks</div><h1>{headline}</h1>
<div class="frame"><div class="shot"><img src="source/{src}" alt="Sporty Stocks iPad screen">{overlay}</div></div></main></html>
'''


def render(html, png, w, h):
    subprocess.run(
        [CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars',
         f'--window-size={w},{h}', '--force-device-scale-factor=1',
         f'--screenshot={png}', html.as_uri()],
        check=True, capture_output=True,
    )
    print(png.relative_to(HERE))


def main():
    for size, (out_dir, w, h, *_rest) in SIZES.items():
        out_dir.mkdir(exist_ok=True)
        for b in BOARDS:
            html = out_dir / f'{b[0]}.html'
            html.write_text(board(*b, size))
            render(html, out_dir / f'{b[0]}.png', w, h)
    tablet = HERE / 'tablet'
    for name, headline, src in TABLET:
        html = tablet / f'{name}.html'
        html.write_text(tablet_board(name, headline, src))
        render(html, tablet / f'{name}.png', 2064, 2752)


if __name__ == '__main__':
    main()
