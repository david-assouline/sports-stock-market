// Configures the Meta (Facebook) SDK on Android and iOS, so Meta ads can
// measure and optimize for installs on both platforms.
//
// The package's own config plugin is not used: it requires a login URL
// scheme and adds Android permissions this app does not want. This plugin
// applies the same pieces without them.
//
// iOS is declared "tracking" in App Store privacy. The App Tracking
// Transparency prompt (expo-tracking-transparency, configured in app.json)
// is shown after onboarding by src/lib/meta.ts; until a player allows it the
// SDK cannot read the IDFA, and installs are still counted through
// SKAdNetwork and Meta's Aggregated Event Measurement.
//
// No login screens are registered (no scheme). The SDK initializes itself
// from the manifest / Info.plist and logs installs and app opens
// automatically; JavaScript only reports the ATT answer.
const { withAndroidManifest } = require('expo/config-plugins')
const {
  withFacebookAppIdString,
  withFacebookManifest,
} = require('react-native-fbsdk-next/plugin/build/withFacebookAndroid')
const {
  withFacebookIOS,
} = require('react-native-fbsdk-next/plugin/build/withFacebookIOS')
const {
  withSKAdNetworkIdentifiers,
} = require('react-native-fbsdk-next/plugin/build/withSKAdNetworkIdentifiers')

// Meta's SKAdNetwork IDs (https://developers.facebook.com/docs/SKAdNetwork),
// the same two the package's own plugin adds.
const META_SKADNETWORK_IDS = ['v9wttpbfk9.skadnetwork', 'n38lu8286q.skadnetwork']

const withMetaSdk = (config, { appID, clientToken } = {}) => {
  if (!appID || !clientToken) {
    // Leave the native config untouched rather than failing every build.
    // Without an app ID the SDK stays inert: it skips initialization and
    // sends nothing.
    return withAndroidManifest(config, (modConfig) => {
      console.warn(
        '[with-meta-sdk] appID or clientToken missing in app.json; the Meta SDK will not report installs in this build.'
      )
      return modConfig
    })
  }

  const props = {
    appID,
    clientToken,
    displayName: config.name,
    isAutoInitEnabled: true,
    autoLogAppEventsEnabled: true,
    advertiserIDCollectionEnabled: true,
  }
  config = withFacebookAppIdString(config, props)
  config = withFacebookManifest(config, props)
  config = withFacebookIOS(config, props)
  config = withSKAdNetworkIdentifiers(config, META_SKADNETWORK_IDS)
  return config
}

module.exports = withMetaSdk
