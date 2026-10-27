# Age rating answers (draft for the owner)

The owner fills these in; they live in App Store Connect (App Information →
Age Rating) and Play Console (Policy → App content → Content rating, IARC).
Drafted 2026-10-27 from what the app does today. Not legal advice.

## Today

- **App Store:** 12+ with "Infrequent/Mild Simulated Gambling" (old scale; the
  2025 questionnaire maps it to 13+).
- **Google Play:** Everyone. That disagrees with the App Store answer and
  likely understates the game: players buy shares in teams with coins and are
  paid out when a team wins its championship, plus a daily random gift reel.

## Recommended answers

| Apple question         | Answer                                                           | Why                                                                                                                                                                                                                 |
| ---------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Simulated gambling     | **Infrequent**                                                   | Coins have no cash value and can't be bought; buying team shares that pay on a championship reads as wagering without money. Keep it "infrequent" while there's no per-game betting.                                |
| Contests               | **Frequent**                                                     | Weekly and all-time leaderboards and weekly challenges with rewards.                                                                                                                                                |
| Loot boxes             | **No**                                                           | Apple defines them as randomized items "for purchase". Gifts are free and nothing in the app is sold. If the Shop ever sells coins or openings, this becomes **Yes** (and Guideline 3.1.1 odds disclosure applies). |
| Gambling (real money)  | **No**                                                           |                                                                                                                                                                                                                     |
| User-generated content | Usernames and profiles only; report and block exist.             |                                                                                                                                                                                                                     |
| Advertising            | Answer to match the Meta SDK / tracking prompt in the iOS build. |                                                                                                                                                                                                                     |

Expected result: **13+**.

**Google Play (IARC):** answer "Yes" to simulated gambling and to
leaderboards/contests. Expect Teen in the US and PEGI 12 in Europe. Since June
2026, PEGI rates daily mechanics that _punish_ missing a day at 12+; the streak
reset counts, and streak freezes soften it.

## Never

- Selling openings, or coins that buy openings: PEGI 16 in Europe, banned for
  minors in Brazil (ECA Digital, March 2026), treated as gambling in Belgium and
  the Netherlands.
- Letting players stake coins on a single game: Apple rates frequent simulated
  gambling 18+.
