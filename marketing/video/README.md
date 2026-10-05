# TikTok ad videos (Remotion)

9:16 ads built from real app screens, the brand crest/coin/Onest, an AI
voiceover and word-timed captions. Android/TikTok campaign plan and copy
rules: never "bet", "wager", "invest", "returns", "cash", "$", league names
or "play money"; say "game", "Sporty Coins", "back your team".

## Make or edit an ad

1. Script: `ads/<id>.json` (one line per scene; `say` is what's spoken when
   it differs from the caption, e.g. "three twenty seven" for "3.27").
2. Voice: `npm run voice [id]` → `public/voice/<id>/` (audio + timing.json).
   Uses ElevenLabs when `ELEVENLABS_API_KEY` (optional `ELEVENLABS_VOICE_ID`)
   is in the repo's `.env.local`; otherwise a macOS `say` placeholder.
3. Preview: `npm run studio`. Render:
   `npm run render -- <id> out/<id>.mp4`
4. New ads: add the JSON, register it in `src/Root.tsx`, and add any new
   scene types in `src/Ad.tsx`.

App screens in `public/screens/` come from the iOS simulator
(`xcrun simctl io <device> screenshot`) with the status bar overridden to 9:41.
Captions sit at y≈1450 and left of x≈920 to clear TikTok's own UI.

Remotion is free for individuals and companies up to 3 people; larger teams
need a company license (remotion.dev/license).
