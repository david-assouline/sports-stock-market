// Where the website sends people to play. The logged-in web app was retired on
// 2026-10-01; trading happens in the iOS / Android app.

export const APP_STORE_ID = '6818886002'

export const APP_STORE_URL = `https://apps.apple.com/app/sporty-stocks-trade-teams/id${APP_STORE_ID}`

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
