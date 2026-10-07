import { spawn, spawnSync } from 'node:child_process'
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parse } from 'dotenv'

const kind = process.argv[2] ?? 'session'
if (!['session', 'trade', 'social', 'daily'].includes(kind))
  throw new Error('Use session, trade, social or daily')
if (kind === 'trade' && !process.argv.includes('--allow-trades'))
  throw new Error('Trading requires --allow-trades for the dedicated account')
const credentials = parse(
  readFileSync(
    kind === 'daily' ? '.env.maestro.daily-share.local' : '.env.maestro.local'
  )
)
const password = credentials.MAESTRO_E2E_PASSWORD
if (!password || !/^sporty-e2e[+.-]/.test(credentials.MAESTRO_E2E_EMAIL ?? ''))
  throw new Error('Dedicated native credentials are missing or invalid')
const device = process.env.MAESTRO_E2E_DEVICE ?? 'emulator-5554'
if (!/^emulator-\d+$/.test(device))
  throw new Error('Use a disposable Android emulator')
const flow = {
  session: 'session-navigation',
  trade: 'trade-round-trip',
  social: 'social-discovery',
  daily: 'daily-share',
}[kind]
const temporary = mkdtempSync(join(tmpdir(), 'sporty-native-'))
chmodSync(temporary, 0o700)
const destination = join('maestro-results', `${flow}-${Date.now()}`)
mkdirSync(destination, { recursive: true, mode: 0o700 })
const env = {
  ...process.env,
  ...credentials,
  JAVA_HOME:
    process.env.JAVA_HOME ??
    '/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home',
  MAESTRO_CLI_NO_ANALYTICS: '1',
  MAESTRO_E2E_ALLOW_MUTATIONS: kind === 'trade' ? 'dedicated-account-only' : '',
}
const sdk = process.env.ANDROID_HOME ?? join(homedir(), 'Library/Android/sdk')
const debug = spawnSync(
  join(sdk, 'platform-tools/adb'),
  [
    '-s',
    device,
    'shell',
    'setprop',
    'debug.firebase.analytics.app',
    'com.sportystocks.twa',
  ],
  { env, encoding: 'utf8' }
)
if (debug.status !== 0) {
  rmSync(temporary, { recursive: true, force: true })
  throw new Error('Cannot enable Firebase debug mode on the selected emulator')
}
const redact = (value) =>
  value
    .replaceAll(password, '[REDACTED]')
    .replaceAll(temporary, resolve(destination))
function preserve(folder, relative = '') {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const source = join(folder, entry.name)
    const target = join(destination, relative, entry.name)
    if (entry.isDirectory()) {
      mkdirSync(target, { recursive: true, mode: 0o700 })
      preserve(source, join(relative, entry.name))
    } else if (/\.(json|log|xml|txt|html|yaml|yml)$/.test(entry.name)) {
      writeFileSync(target, redact(readFileSync(source, 'utf8')), {
        mode: 0o600,
      })
    } else if (entry.name.endsWith('.png')) {
      writeFileSync(target, readFileSync(source), { mode: 0o600 })
    }
  }
}
let output = ''
let code = 1
try {
  code = await new Promise((resolve, reject) => {
    const child = spawn(
      'maestro',
      [
        '--device',
        device,
        'test',
        '--test-output-dir',
        temporary,
        `apps/mobile/.maestro/${flow}.yaml`,
      ],
      { env, stdio: ['ignore', 'pipe', 'pipe'] }
    )
    child.stdout.on('data', (chunk) => {
      output += chunk.toString()
    })
    child.stderr.on('data', (chunk) => {
      output += chunk.toString()
    })
    child.on('error', reject)
    child.on('close', (value) => resolve(value ?? 1))
  })
} finally {
  preserve(temporary)
  writeFileSync(join(destination, 'run.log'), redact(output), { mode: 0o600 })
  rmSync(temporary, { recursive: true, force: true })
}
process.stdout.write(redact(output))
console.log(
  `Native result: ${code === 0 ? 'PASS' : 'FAIL'}; redacted artifacts: ${destination}`
)
process.exitCode = code
