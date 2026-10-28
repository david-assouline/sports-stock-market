// Uploads an Android App Bundle straight to Google Play, without EAS Submit
// (its free-tier queue held 2.2.0 for most of an hour). Uses the same service
// account and track/release status as eas.json's production submit profile,
// so the release lands as a draft until someone sends it for review.
//
//   node scripts/upload-play.mjs path/to/app.aab
import { createSign } from 'node:crypto'
import { readFileSync } from 'node:fs'

const [aabPath] = process.argv.slice(2)
if (!aabPath) {
  console.error('Usage: node scripts/upload-play.mjs path/to/app.aab')
  process.exit(1)
}

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url)))
const submit = read('../eas.json').submit.production.android
const packageName = read('../app.json').expo.android.package
const key = read(`../${submit.serviceAccountKeyPath}`)

async function accessToken() {
  const b64 = (v) => Buffer.from(JSON.stringify(v)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: key.client_email,
    scope: 'https://www.googleapis.com/auth/androidpublisher',
    aud: key.token_uri,
    iat: now,
    exp: now + 3600,
  })}`
  const signature = createSign('RSA-SHA256')
    .update(unsigned)
    .sign(key.private_key, 'base64url')
  const res = await fetch(key.token_uri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${signature}`,
    }),
  })
  if (!res.ok) throw new Error(`Token request failed: ${res.status}`)
  return (await res.json()).access_token
}

const token = await accessToken()
const api = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}`
async function call(url, init = {}) {
  const res = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...init.headers },
  })
  const body = await res.text()
  if (!res.ok)
    throw new Error(`${init.method ?? 'GET'} ${url}: ${res.status} ${body}`)
  return body ? JSON.parse(body) : {}
}

const edit = await call(`${api}/edits`, { method: 'POST' })
const editUrl = `${api}/edits/${edit.id}`
console.log(`Uploading ${aabPath} to ${packageName}…`)
const bundle = await call(
  `https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/${packageName}/edits/${edit.id}/bundles?uploadType=media`,
  {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: readFileSync(aabPath),
  }
)
await call(`${editUrl}/tracks/${submit.track}`, {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    track: submit.track,
    releases: [
      {
        versionCodes: [String(bundle.versionCode)],
        status: submit.releaseStatus,
      },
    ],
  }),
})
await call(`${editUrl}:commit`, { method: 'POST' })
console.log(
  `versionCode ${bundle.versionCode} is on the ${submit.track} track as a ${submit.releaseStatus} release.`
)
