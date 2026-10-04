// Configures the Meta (Facebook) SDK on Android only, so Meta ads can
// measure and optimize for installs.
//
// The package's own config plugin also edits Info.plist, adds SKAdNetwork
// IDs and can add an App Tracking Transparency prompt. iOS is declared
// "no tracking" in App Store privacy, so this plugin applies only the Android
// half, and package.json excludes the native module from iOS autolinking.
//
// No login screens are registered (no scheme), and nothing is imported from
// JavaScript: the SDK initializes itself from the manifest and logs installs
// and app opens automatically.
const { withAndroidManifest } = require('expo/config-plugins')
const {
  withFacebookAppIdString,
  withFacebookManifest,
} = require('react-native-fbsdk-next/plugin/build/withFacebookAndroid')

const withMetaSdkAndroid = (config, { appID, clientToken } = {}) => {
  if (!appID || !clientToken) {
    // Leave the manifest untouched rather than failing every build. Without
    // an app ID the SDK stays inert: it skips initialization and sends nothing.
    return withAndroidManifest(config, (modConfig) => {
      console.warn(
        '[with-meta-sdk-android] appID or clientToken missing in app.json; the Meta SDK will not report installs in this build.'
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
  return config
}

module.exports = withMetaSdkAndroid
