import { randomBytes } from 'node:crypto'
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { config, parse } from 'dotenv'

config({ path: '.env.local', quiet: true })
const execute = process.argv.includes('--execute')
const credentialsPath = '.env.maestro.local'
const email = 'sporty-e2e+android@sportystocks.com'
const username = 'sporty_e2e_android'
const saved = existsSync(credentialsPath)
  ? parse(readFileSync(credentialsPath))
  : {}
if (saved.MAESTRO_E2E_EMAIL && saved.MAESTRO_E2E_EMAIL !== email)
  throw new Error('Existing native credentials belong to a different account')
const password =
  saved.MAESTRO_E2E_PASSWORD ?? randomBytes(24).toString('base64url')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key || !serviceKey)
  throw new Error('Hosted Supabase configuration missing')
const options = { auth: { persistSession: false, autoRefreshToken: false } }
const admin = createClient(url, serviceKey, options)
const player = createClient(url, key, options)
const { data: existing, error: lookupError } = await admin
  .from('users')
  .select('id')
  .eq('email', email)
  .maybeSingle()
if (lookupError) throw lookupError
if (!execute) {
  console.log(
    `Dry run: ${existing ? 'reuse' : 'create'} dedicated native account ${email}; no writes`
  )
  process.exit(0)
}
let id = existing?.id
if (id) {
  const { data, error } = await admin.auth.admin.getUserById(id)
  if (error) throw error
  if (
    data.user.app_metadata?.test_account !== 'native_e2e' ||
    !saved.MAESTRO_E2E_PASSWORD
  )
    throw new Error(
      'Refusing to reset an existing account without its dedicated marker and saved credentials'
    )
} else {
  // Save first so interrupted provisioning never loses the generated password.
  writeFileSync(
    credentialsPath,
    `# Dedicated native QA only; ignored; never commit\nMAESTRO_E2E_EMAIL=${email}\nMAESTRO_E2E_PASSWORD=${password}\nMAESTRO_E2E_USERNAME=${username}\n`,
    { mode: 0o600 }
  )
  chmodSync(credentialsPath, 0o600)
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { test_account: 'native_e2e' },
  })
  if (error) throw error
  id = data.user.id
}
const { error: loginError } = await player.auth.signInWithPassword({
  email,
  password,
})
if (loginError) throw loginError
const { data: profile, error: profileError } = await player.rpc(
  'get_account_profile'
)
if (profileError) throw profileError
if (!profile.onboarded_at) {
  const { error } = await player.rpc('update_player_account', {
    p_username: username,
    p_avatar_key: 'star',
  })
  if (error) throw error
} else if (profile.username !== username) {
  throw new Error(
    'Dedicated profile identity differs from the expected username'
  )
}
const { data: holdings, error: holdingsError } = await player
  .from('holdings')
  .select('team_id')
  .eq('user_id', id)
if (holdingsError) throw holdingsError
const { data: market, error: marketError } = await player.rpc('get_market')
if (marketError) throw marketError
const owned = new Set(holdings.map((h) => h.team_id))
const team = market
  .filter(
    (t) =>
      !t.is_locked &&
      Number(t.price) >= 0.5 &&
      Number(t.price) <= Number(profile.balance) &&
      !owned.has(t.id)
  )
  .sort((a, b) => Number(b.price) - Number(a.price))[0]
if (!team)
  throw new Error('No affordable unlocked team without an existing holding')
const env = {
  MAESTRO_E2E_EMAIL: email,
  MAESTRO_E2E_PASSWORD: password,
  MAESTRO_E2E_USERNAME: username,
  MAESTRO_E2E_USER_ID: id,
  MAESTRO_E2E_TEAM_ID: team.id,
  MAESTRO_E2E_TEAM_NAME: team.full_name,
}
writeFileSync(
  credentialsPath,
  '# Dedicated native QA only; ignored; never commit\n' +
    Object.entries(env)
      .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
      .join('\n') +
    '\n',
  { mode: 0o600 }
)
chmodSync(credentialsPath, 0o600)
await player.auth.signOut()
console.log(
  JSON.stringify({
    email,
    username,
    id,
    team: team.full_name,
    teamId: team.id,
    balance: profile.balance,
    credentialsPath,
  })
)
