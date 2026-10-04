// Publishes an over-the-air JS update to a build profile's channel.
// `eas update` bundles locally and does not read a profile's `env` from
// eas.json, so an update published without these values would ship a bundle
// that throws on launch (see src/lib/supabase.ts). Reuse the profile's env so
// builds and updates can never disagree.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const [profile = 'production', ...rest] = process.argv.slice(2)
const eas = JSON.parse(readFileSync(new URL('../eas.json', import.meta.url)))
const build = eas.build?.[profile]
if (!build?.channel) {
  console.error(`eas.json has no build profile "${profile}" with a channel.`)
  process.exit(1)
}

const result = spawnSync(
  'npx',
  [
    'eas-cli@latest',
    'update',
    '--channel',
    build.channel,
    '--environment',
    build.environment ?? profile,
    ...rest,
  ],
  {
    stdio: 'inherit',
    env: { ...process.env, ...build.env },
    cwd: new URL('..', import.meta.url),
  }
)
process.exit(result.status ?? 1)
