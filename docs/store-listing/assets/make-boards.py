#!/usr/bin/env python3
"""Store screenshot boards (light). Writes one HTML board per screen for
Google Play (1080x1920, this folder) and iPhone 6.7" (1284x2778, iphone/),
then renders each to PNG with headless Chrome.

Sources are real simulator captures (1206x2622) in source/. The Home capture
gets mock movement on its P&L lines (marketing only; positions are in source
pixels). Run: python3 make-boards.py
"""
import pathlib
import subprocess

HERE = pathlib.Path(__file__).resolve().parent
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
SRC_W = 1206

BOARDS = [
    # file, headline, source, crop top (source px)
    ('01-home', 'Your teams.<br>Your portfolio.', 'home.png', 470),
    ('02-team', 'Buy shares.<br>Back your teams.', 'team.png', 170),
    ('03-market', 'The stock market<br>game for sports fans.', 'market.png', 150),
    ('04-ranks', 'Your picks.<br>Your bragging rights.', 'ranks.png', 150),
    ('05-game', 'Keep the streak.<br>Earn your coins.', 'game.png', 400),
    ('06-invite', 'Better with<br>friends.', 'invite.png', 330),
]

# Mock P&L lines for 01-home: (center y, text, gain?)
HOME_MOCK = [
    (693, '12.60', '+9.20%', True),
    (880, '21.20', '+18.40%', True),
    (1065, '9.00', '+10.86%', True),
    (1250, '3.30', '−4.33%', False),
    (1437, '6.44', '+16.37%', True),
]

SIZES = {
    # out dir, board w, board h, brand top, h1 top, h1 size, capture top
    'play': (HERE, 1080, 1920, 40, 93, 96, 358),
    'iphone': (HERE / 'iphone', 1284, 2778, 64, 140, 116, 460),
}


def mock_overlay() -> str:
    rows = []
    for y, amount, pct, gain in HOME_MOCK:
        color = '#1A7F36' if gain else '#C2410C'
        sign = '+' if gain else '−'
        rows.append(
            f'<div class="mock" style="top:{y - 32}px">'
            f'<span style="color:{color}">{sign}<img src="source/coin-green.svg" alt="">{amount}</span>'
            f'<span style="color:{color}">({pct})</span></div>'
        )
    return ''.join(rows)


def board(name, headline, src, crop, size):
    out_dir, w, h, brand_top, h1_top, h1_size, cap_top = SIZES[size]
    scale = w / SRC_W
    prefix = '' if out_dir == HERE else '../'
    overlay = mock_overlay() if name == '01-home' else ''
    overlay = overlay.replace('src="source/', f'src="{prefix}source/')
    return f'''<!doctype html><html lang="en"><meta charset="utf-8"><title>{name}</title>
<style>
@font-face{{font-family:Onest;src:url({prefix}fonts/onest-bold.ttf);font-weight:700}}
@font-face{{font-family:Onest;src:url({prefix}fonts/onest-semibold.ttf);font-weight:600}}
@font-face{{font-family:Onest;src:url({prefix}fonts/onest-regular.ttf);font-weight:400}}
*{{box-sizing:border-box}}
html,body{{margin:0;background:#F2F3F6;color:#0C0E14;font-family:Onest,sans-serif}}
.board{{width:{w}px;height:{h}px;position:relative;overflow:hidden;background:#F2F3F6}}
.brand{{position:absolute;left:{round(54 * w / 1080)}px;top:{brand_top}px;font-size:{round(28 * w / 1080)}px;font-weight:600;letter-spacing:-.5px;color:#5D6270}}
h1{{position:absolute;left:{round(54 * w / 1080)}px;top:{h1_top}px;margin:0;font-size:{h1_size}px;line-height:1.04;letter-spacing:{-h1_size * 0.05}px;font-weight:700}}
.capture{{position:absolute;left:0;top:{cap_top}px;width:{w}px;height:{h - cap_top}px;overflow:hidden;background:#FFFFFF;border-radius:{round(48 * w / 1080)}px {round(48 * w / 1080)}px 0 0}}
.shot{{position:absolute;left:0;top:{-crop * scale}px;width:{SRC_W}px;height:2622px;transform:scale({scale});transform-origin:0 0}}
.shot>img{{display:block;width:{SRC_W}px;height:2622px}}
.mock{{position:absolute;right:66px;height:64px;padding-left:40px;display:flex;align-items:center;gap:16px;background:#FFFFFF;font-size:40px;font-weight:400;font-variant-numeric:tabular-nums}}
.mock img{{height:.8em;width:auto;vertical-align:-.08em;margin:0 .06em}}
</style>
<main class="board"><div class="brand">Sporty Stocks</div><h1>{headline}</h1>
<div class="capture"><div class="shot"><img src="{prefix}source/{src}" alt="Sporty Stocks app screen">{overlay}</div></div></main></html>
'''


def main():
    for size, (out_dir, w, h, *_rest) in SIZES.items():
        out_dir.mkdir(exist_ok=True)
        for name, headline, src, crop in BOARDS:
            html = out_dir / f'{name}.html'
            html.write_text(board(name, headline, src, crop, size))
            png = out_dir / f'{name}.png'
            subprocess.run(
                [CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars',
                 f'--window-size={w},{h}', '--force-device-scale-factor=1',
                 f'--screenshot={png}', html.as_uri()],
                check=True, capture_output=True,
            )
            print(png.relative_to(HERE))


if __name__ == '__main__':
    main()
