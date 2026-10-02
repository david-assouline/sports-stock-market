# Dark theme audit — 2026-10-02

## Changes and verification

- ThemeProvider mounts its children after reading the saved explicit preference and applying native appearance. Missing/corrupt preferences or failed reads use light. Startup reads/native setup have two-second bounds so a failed storage/native call cannot indefinitely hold startup.
- Native app appearance and root/gesture backgrounds follow the selected theme. The existing theme-aware status bar stays in place. All account, market, search and invite TextInputs set keyboardAppearance and selection color explicitly.
- Profile invite copy uses onInk; the sell button spinner also uses onInk.
- Team chart strokes meet 3:1 on the selected canvas. Team surfaces retain their existing white-text-compatible colors.
- Four regressions pass for restoration ordering, corrupt/unavailable storage/native fallback, chart contrast and regular/inverted palette text. Mobile/web TypeScript, mobile lint and iOS production export pass.
- Owner selected Dark in the simulator. After terminate/relaunch, Home reopened dark with readable labels, SC glyphs, P&L panels, status bar and inverted floating navigation. Evidence: /tmp/sporty-dark-cold-launch.png.

## Code review scope

Reviewed Home, Market, Shop placeholder, Ranks, Profile, team, trade, activity, achievements, public profiles/search/invite, account loading/onboarding/editing, sign-in, recovery and callback/invite routes, plus shared text/coin/cards/navigation/game/share components.

Fixed white text remains intentional on adjusted team surfaces, the dark rank panel and share cards. Exported share imagery uses its own fixed background rather than the app theme. The deferred Shop catalogue remains preserved and is not a live release screen.

## Remaining device checks

Keyboard/dialog appearance and all-screen visual walkthrough remain pending. The simulator Home capture verifies restored dark appearance, not every screen or frame of launch. A release build is required to verify the native splash transition reliably; development launch tooling adds overlays. The splash remains the existing graphite brand splash and does not read a saved JavaScript preference.

Preference persistence is best effort if device storage is unavailable. No system-following theme setting was introduced.
