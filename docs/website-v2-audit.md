# Website v2 audit — 2026-10-02

Direction: graphite marketing pages, Onest for copy and all numbers, quiet content hierarchy, real data and a Market capture in a phone frame. No mosaic, example stock card, fake trading feed, fake player statistics or team-branded page chrome. Sport names/emoji in public copy; route/data identifiers remain unchanged.

| Page family                                | Review and outcome                                                                                                                                                                                    |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Home                                       | Asymmetric hero, real Market capture, interactive team/shares/price-move demo, simple rules, sport links, real weekly board and current market movers. Dodgers is the default; slogan choice pending. |
| Get app                                    | Official badges shared sitewide; no generic App Store homepage link. iOS reads Coming soon until a verified listing is configured.                                                                    |
| Team index / sport                         | Removed moving ticker from the shared layout; retained useful browsing rows and neutral surfaces.                                                                                                     |
| Team detail                                | Replaced colored header with graphite, chart uses gain/loss color, standard official download badges. Price history, locks and odds remain factual team detail.                                       |
| Compare index / sport / matchup            | Plain lists and two comparison panels; removed decorative team-color top borders.                                                                                                                     |
| How to play / About / Learn                | Existing editorial hierarchy and generous spacing retained; common header and badges corrected.                                                                                                       |
| Glossary index / term                      | Search/browse and readable article hierarchy retained; championship copy corrected and numeric font unified.                                                                                          |
| Contact / Privacy / Terms / Delete account | Existing straightforward support/legal content retained; shared navigation and store destinations corrected.                                                                                          |
| Invite                                     | Existing code and download flow retained; inherits official badges and availability fallback.                                                                                                         |
| Navigation / footer                        | Added native disclosure menu on phones; fewer distractions, neutral CTAs, sport names and official assets.                                                                                            |

## Verification

- Hosted public leaderboard migration applied. Anonymous rollback check passes: max ten rows, sanitized usernames, no account identifiers/email fields, no raw account rows accessible through RLS. Authenticated leaderboard grants remain unchanged.
- Homepage market uses one existing market RPC rather than a query for every team. Independent market and weekly leaderboard reads run in parallel.
- Phone-width browser checks (390 px): How to play, About, Learn, Glossary, Contact, Privacy, Terms, Delete account, Get app, Teams, Hockey, Canadiens, Compare and Hockey comparisons render without horizontal page overflow or generic App Store links.
- Demo loss scenario verified in the browser against actual Dodgers price; no browser errors reported. Onest computed font confirmed on share quantities, percent choices and numbered steps.
- Production build completed (1,605 generated pages); web typecheck/lint pass. Final Market screenshot captured directly from the simulator without relaunching; no deep-link prompt or Expo gear. Home also passed the 320 px overflow check.

## Store assets

Unmodified official SVGs downloaded from [Apple marketing resources](https://developer.apple.com/app-store/marketing/guidelines/) and [Google Partner Marketing Hub](https://partnermarketinghub.withgoogle.com/brands/google-play/google-play/lockups-icons-badges/). Keep proportions, artwork and clear space intact. Source asset URLs and retrieval date recorded in `public/assets/stores/README.md`.

Actual iOS listing URL is still required from the owner; set `NEXT_PUBLIC_APP_STORE_URL` once verified. The code validates an app-specific apps.apple.com URL and otherwise shows iOS Coming soon. No listing ID has been invented and no app has been published.
