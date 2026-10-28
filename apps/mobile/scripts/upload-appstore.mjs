// Uploads an iOS build straight to App Store Connect, without EAS Submit.
// Authenticates with the "Sporty Stocks local uploads" team API key (App
// Manager). altool finds the private key by name in
// ~/.appstoreconnect/private_keys/AuthKey_<id>.p8, which stays off the repo.
//
//   node scripts/upload-appstore.mjs path/to/app.ipa
import { spawnSync } from 'node:child_process'

const KEY_ID = 'K7UM3NZYNB'
const ISSUER_ID = '27db6181-6806-446c-9de5-6fac85b27319'

const [ipaPath] = process.argv.slice(2)
if (!ipaPath) {
  console.error('Usage: node scripts/upload-appstore.mjs path/to/app.ipa')
  process.exit(1)
}

const result = spawnSync(
  'xcrun',
  [
    'altool',
    '--upload-app',
    '--type',
    'ios',
    '--file',
    ipaPath,
    '--apiKey',
    KEY_ID,
    '--apiIssuer',
    ISSUER_ID,
  ],
  { stdio: 'inherit' }
)
process.exit(result.status ?? 1)
