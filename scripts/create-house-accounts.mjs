/** Owner-authorized house accounts that trade through the house-trades cron.
 * node scripts/create-house-accounts.mjs            (dry run, no writes)
 * node scripts/create-house-accounts.mjs --execute
 * They sign in with nobody's credentials: the password is random and discarded.
 * Remove them all with DELETE FROM auth.users WHERE id IN (SELECT user_id FROM house_accounts).
 */
import { randomBytes, randomInt } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { config } from 'dotenv'
import { z } from 'zod'

config({ path: '.env.local', quiet: true })
const env = z
  .object({
    NEXT_PUBLIC_SUPABASE_URL: z.url(),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  })
  .parse(process.env)
const db = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } }
)
const execute = process.argv.includes('--execute')
const handles = [
  'mattyp_27',
  'jlo.sports',
  'puckdaddy88',
  'kev_on_the_line',
  'dynastybuilder',
  'tash.m',
  'bigdawg_ray',
  'nate_buckets',
  'sundayscaries',
  'rizzo_4',
  'coachdee',
  'hailmaryhank',
  'ana_g',
  'thunderstruck23',
  'mikey.t',
  'shottaker',
  'dani_rose',
  'bullpen_bill',
  'chris_v',
  'zambonidriver',
  'priya.k',
  'flagonthefield',
  'jaybird_11',
  'lou.mtl',
  'sam_the_scout',
]
const avatars = [
  'initials',
  'initials',
  'initials',
  'hockey',
  'football',
  'basketball',
  'baseball',
  'star',
  'flame',
]
assert(
  handles.every((h) => /^[A-Za-z0-9_.-]{3,20}$/.test(h)),
  'Bad handle'
)
function assert(ok, message) {
  if (!ok) throw new Error(message)
}

const { data: taken, error } = await db
  .from('users')
  .select('username')
  .in('username', handles)
if (error) throw error
const free = handles.filter(
  (h) => !taken.some((t) => t.username.toLowerCase() === h.toLowerCase())
)
const { data: teams, error: teamsError } = await db.from('teams').select('id')
if (teamsError) throw teamsError
console.log(
  `${execute ? 'Creating' : 'Dry run: would create'} ${free.length} house accounts` +
    (free.length < handles.length
      ? ` (skipping taken: ${handles.filter((h) => !free.includes(h)).join(', ')})`
      : '')
)
if (!execute) {
  console.log(free.join(', '))
  process.exit(0)
}
for (const handle of free) {
  const { data, error: createError } = await db.auth.admin.createUser({
    email: `house+${handle.replaceAll('.', '-')}@sportystocks.com`,
    password: randomBytes(24).toString('base64url'),
    email_confirm: true,
    app_metadata: { house_account: true },
  })
  if (createError) throw createError
  const id = data.user.id
  // Register before profile edits so a failure never leaves an unflagged account.
  const { error: houseError } = await db
    .from('house_accounts')
    .insert({ user_id: id })
  if (houseError) throw houseError
  const team = randomInt(3) ? teams[randomInt(teams.length)] : null
  const { error: profileError } = await db
    .from('users')
    .update({
      username: handle,
      avatar_key: avatars[randomInt(avatars.length)],
      onboarded_at: new Date().toISOString(),
      favorite_team_id: team?.id ?? null,
    })
    .eq('id', id)
  if (profileError) throw profileError
  console.log(`Created ${handle}`)
}
