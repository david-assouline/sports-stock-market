// Where the website sends people to play. The logged-in web app was retired on
// 2026-10-01; trading happens in the iOS / Android app.

export const APP_STORE_ID = '6818886002'

export const APP_STORE_URL = `https://apps.apple.com/app/sporty-stocks-trade-teams/id${APP_STORE_ID}`

// App Store Connect provider token, from Analytics → Campaigns. Public: it
// appears in every campaign link.
const APP_STORE_PROVIDER_TOKEN = '129303591'

/**
 * The App Store link for the website's install buttons. pt/ct put website
 * installs under the "website" campaign in App Store Connect (shown once at
 * least 5 accounts have installed through it). Keep the bare APP_STORE_URL
 * for structured data.
 */
export const APP_STORE_WEBSITE_URL = `${APP_STORE_URL}?pt=${APP_STORE_PROVIDER_TOKEN}&ct=website&mt=8`

export const PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.sportystocks.twa'

/**
 * The Play link for the website's install buttons. The referrer puts website
 * installs under their own source in Play Console acquisition reports. Keep
 * the bare PLAY_STORE_URL for structured data, where it names the listing.
 */
export const PLAY_STORE_WEBSITE_URL = `${PLAY_STORE_URL}&referrer=${encodeURIComponent(
  'utm_source=sportystocks.com&utm_medium=website'
)}`
