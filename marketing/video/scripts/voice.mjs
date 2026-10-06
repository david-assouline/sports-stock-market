// Generates the voiceover and word timings for each ad in ads/*.json.
//
// With ELEVENLABS_API_KEY (and optionally ELEVENLABS_VOICE_ID) in the repo's
// .env.local it uses ElevenLabs' with-timestamps endpoint, so captions follow
// the real speech. Without a key it makes a placeholder with macOS `say` and
// spreads word timings evenly, which is enough to cut a draft.
//
// Output: public/voice/<ad>/<n>.(mp3|m4a) and public/voice/<ad>/timing.json
// `say` is what's spoken when it differs from the caption (numbers, mostly).
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('..', import.meta.url).pathname
const envFile = join(root, '../../.env.local')
const env = { ...process.env }
if (existsSync(envFile))
  for (const line of readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*(ELEVENLABS_[A-Z_]+)\s*=\s*"?([^"\n]*)"?/)
    if (m && !env[m[1]]) env[m[1]] = m[2]
  }
// VOICE=placeholder forces the macOS voice (e.g. when ElevenLabs credits run out).
const KEY = process.env.VOICE === 'placeholder' ? undefined : env.ELEVENLABS_API_KEY
// Default: "Brian", a deep, conversational American voice. Override with ELEVENLABS_VOICE_ID.
const VOICE = env.ELEVENLABS_VOICE_ID || 'nPczCjzI2devNBz1zQrb'

const MODEL = 'eleven_v4'
const only = process.argv[2]

// Lines repeat across ads; cache ElevenLabs results by voice + text.
const cacheDir = join(root, '.voice-cache')
mkdirSync(cacheDir, { recursive: true })
async function speak(text, voice = VOICE) {
  const key = createHash('sha1').update(MODEL + '|' + voice + '|' + text).digest('hex')
  const file = join(cacheDir, key + '.json')
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'))
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voice}/with-timestamps`,
    {
      method: 'POST',
      headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        model_id: MODEL,
        voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.35 },
      }),
    }
  )
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${await res.text()}`)
  const json = await res.json()
  writeFileSync(file, JSON.stringify(json))
  return json
}

// The payout sound effect is public/sfx/yay.mp3 (supplied by the owner).
const ads = readdirSync(join(root, 'ads')).filter((f) => f.endsWith('.json'))

/** Word timings from ElevenLabs character alignment. */
function wordsFromAlignment(caption, a) {
  const chars = a.characters
  const words = []
  let cur = null
  chars.forEach((ch, i) => {
    if (/\s/.test(ch)) {
      if (cur) words.push(cur)
      cur = null
      return
    }
    if (!cur) cur = { start: a.character_start_times_seconds[i], end: 0, spoken: '' }
    cur.spoken += ch
    cur.end = a.character_end_times_seconds[i]
  })
  if (cur) words.push(cur)
  return mapToCaption(caption, words)
}

/** Even spread, weighted by word length (placeholder voice). */
function wordsEven(caption, duration) {
  const w = caption.split(/\s+/)
  const total = w.reduce((s, x) => s + x.length + 2, 0)
  let t = 0.05
  return w.map((text) => {
    const d = ((text.length + 2) / total) * (duration - 0.1)
    const out = { text, start: t, end: t + d }
    t += d
    return out
  })
}

// Spoken words can differ from the caption ("three twenty seven" vs "3.27");
// spread caption words over the spoken span proportionally.
function mapToCaption(caption, spoken) {
  const cw = caption.split(/\s+/)
  if (cw.length === spoken.length)
    return cw.map((text, i) => ({ text, start: spoken[i].start, end: spoken[i].end }))
  const start = spoken[0].start
  const end = spoken[spoken.length - 1].end
  return wordsEven(caption, end - start).map((w) => ({
    ...w,
    start: w.start + start,
    end: w.end + start,
  }))
}

function seconds(file) {
  const out = execFileSync('afinfo', [file]).toString()
  return Number(out.match(/estimated duration: ([\d.]+)/)[1])
}

for (const f of ads) {
  const ad = JSON.parse(readFileSync(join(root, 'ads', f), 'utf8'))
  if (only && ad.id !== only) continue
  const dir = join(root, 'public/voice', ad.id)
  mkdirSync(dir, { recursive: true })
  const lines = []
  for (const [n, line] of ad.lines.entries()) {
    const spoken = line.say ?? line.text
    if (KEY) {
      const json = await speak(spoken, ad.voice ?? VOICE)
      const file = `${n}.mp3`
      writeFileSync(join(dir, file), Buffer.from(json.audio_base64, 'base64'))
      const a = json.alignment
      const duration = a.character_end_times_seconds.at(-1)
      lines.push({ ...line, file, duration, words: wordsFromAlignment(line.text, a) })
    } else {
      const aiff = join(dir, `${n}.aiff`)
      const file = `${n}.m4a`
      execFileSync('say', ['-v', 'Samantha', '-r', '185', '-o', aiff, spoken])
      execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', aiff, join(dir, file)])
      execFileSync('rm', [aiff])
      const duration = seconds(join(dir, file))
      lines.push({ ...line, file, duration, words: wordsEven(line.text, duration) })
    }
    process.stdout.write(`${ad.id} ${n} ${lines.at(-1).duration.toFixed(2)}s\n`)
  }
  writeFileSync(
    join(dir, 'timing.json'),
    JSON.stringify({ voice: KEY ? 'elevenlabs' : 'placeholder', lines }, null, 2)
  )
}
