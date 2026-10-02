// Where the website sends people to play. The logged-in web app was retired on
// 2026-10-01; trading happens in the iOS / Android app.

/** Set only to this app's verified listing, never to the App Store homepage. */
const iosListing = process.env.NEXT_PUBLIC_APP_STORE_URL
export const APP_STORE_URL =
  iosListing &&
  /^https:\/\/apps\.apple\.com\/(?:[a-z]{2}\/)?app\/[^\s]*id\d+(?:[/?].*)?$/.test(
    iosListing
  )
    ? iosListing
    : null

export const PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.sportystocks.twa'
