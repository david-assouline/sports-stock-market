# Sporty Stocks brand book

**Direction: 06 · Home Colors+** (chosen 2026-10-01). It is direction 05 "Home
Colors" (the teams bring the color) plus the light mode from 01 "Prime Time"
and the streak and challenge pieces from 03 "Clubhouse".

The live, editable canvas is
<https://claude.ai/artifact/PP8fypPC9eLCk9oxpZzK9L> ("Sporty Stocks Brand
Book"). This folder is the versioned copy, so the brand book survives without
the canvas.

| Folder     | What it holds                                                                                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `renders/` | A PNG of every board. Open these to read the book. File names mirror the canvas paths (`book__Color.png` is `canvas/book/Color.dc.html`).                                                  |
| `canvas/`  | The canvas source: `canvas.json` (layout, pages, notes) and one `.dc.html` per board. Asset links point at `../assets/`.                                                                   |
| `assets/`  | The hex S logo (`logo-hex-s.png`), the coin glyph (`coin-green.svg` for light surfaces, `coin-white.svg` for graphite and team colors) and two app screenshots used on the website boards. |

The code source of truth for tokens is
[`packages/brand/src/tokens.ts`](../../packages/brand/src/tokens.ts), which
both the Expo app and the website import. When the two disagree, fix one of
them on purpose and note it below.

## Board index

| Canvas page       | Boards                                                                                                                  |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Directions        | 01 Prime Time, 02 Floodlight, 03 Clubhouse, 04 Front Page, 05 Home Colors, **06 Home Colors+ (chosen)**                 |
| Brand Book        | 1.0 Cover and principles, 1.1 Logo, 1.2 Color, 1.2b Currency, 1.3 Type, 1.4 Icons and motion, 1.5 Voice, 1.6 Components |
|                   | 2.1–2.8 Mobile: Home, Market, Team, Trade sheet, Celebration, Leaderboard, Profile, Home dark                           |
|                   | 3.1–3.3 Web: Dashboard, Market, Leaderboard (superseded by the website redesign page)                                   |
|                   | 4.1–4.3 Marketing: Landing, App Store screenshots, Social templates. 5.0 Developer handoff                              |
| Navigation & Shop | Bottom bar options A–D (**B, floating pill, chosen**), Shop and Redeem sheet                                            |
| Website redesign  | "Arena": Home desktop and phone, Team, League, Matchup, Glossary, **Home v2 (chosen)**                                  |

## The essentials

**Principles.** The teams bring the color; the chrome stays neutral. One hero
number per screen. Green means up, only. Gold is for the game. Celebrate
loudly, lose quietly.

**Color.**

| Role    | Light     | Dark      | Rule                                 |
| ------- | --------- | --------- | ------------------------------------ |
| bg      | `#FFFFFF` | `#0C0E14` |                                      |
| surface | `#F2F3F6` | `#171A22` |                                      |
| line    | `#E2E4EA` | `#262A35` |                                      |
| text    | `#0C0E14` | `#F4F5F8` | Primary buttons are ink, never green |
| text-2  | `#3B404C` | `#B4B9C6` |                                      |
| text-3  | `#5D6270` | `#8D93A3` |                                      |
| gain    | `#1A7F36` | `#7FE38A` |                                      |
| loss    | `#C2410C` | `#FF7A66` |                                      |
| coin    | `#23963F` | `#FFFFFF` | Coin glyph only                      |
| brand   | `#58CF5C` | `#58CF5C` | Logo only                            |
| trophy  | `#FFD23F` | `#FFD23F` | Streaks, challenges, badges only     |

Team tint rule: team headers, charts and the Buy button take the team's
primary. If white text on it is under 4.5:1, use the secondary; if that also
fails, darken the primary until it passes.

**Type.** Onest for everything, every number included, always with tabular
figures. Martian Mono only for overlines (and codes, like an invite code).
See "Numbers" under the decisions below; it overrides the boards.

**Currency.** Never `$`, "USD", "dollars" or "cash". Amounts are Sporty Coins,
written with the flat hex S coin before the number (0.8em high, −0.08em
baseline). Signs go before the coin; only the number takes gain or loss color.

**Components.** Radii 8 / 12 / 16 / 20 / 28 and pill, 4px grid. No borders
where a surface tint will do; no shadows except floating sheets. Icons are
Lucide, 2px stroke.

**Voice.** The friend at the bar who knows the odds: confident, quick, never
smug. Lead with the number. Always play money. No emoji in product UI
(sport emoji labels below are the one exception).

## Decisions made after the book

These came later in the redesign and override the boards where they differ.

- **Currency name:** Sporty Coins. New players start with 1,000.
- **Mobile:** logged-in play lives in the Expo app (`apps/mobile`); bottom bar
  is B, the floating pill.
- **Shop:** cosmetics (frames, flair, sale effects, the Midnight theme) and a
  seasonal pass, bought with Sporty Coins and never with money. Decided
  2026-11-01: a purchase spends coins, so it lowers the portfolio and its
  leaderboard value. There is no per-player limit. The catalogue lives in the
  `cosmetics` table.
- **League names:** never shown. Use the sport name (Hockey, Football…) or its
  emoji (🏒 🏈 🏀 ⚾); the shared list is `packages/brand/src/sports.ts`. Boards
  that still show NBA, NHL and so on predate this rule.
- **"Title odds":** never used, in the app or marketing. "Championship odds"
  and "wins the title" are fine.
- **"Play money":** never used, and not replaced with "no cash value"-style
  copy. Just Sporty Coins.
- **Website:** dark theme, Home v2 without the mosaic, app colors rather than
  one team's colors (visitors follow teams across sports), "all major sports"
  instead of league names.
- **Numbers (2026-10-05):** every number in the app (prices, coins, % change
  chips, ranks, chart labels, counts) uses Onest with tabular figures, the
  same face as the Home portfolio number. Martian Mono is no longer used for
  change chips, tickers or timeframes, only for overlines and codes. The
  small figure style (`type.mono`) is 13/18 Onest 500. The website already
  maps `font-mono` to Onest.
- **Type scale:** the hero number is 46/52 in code (`tokens.ts`) versus 48/52
  on the Type board.
