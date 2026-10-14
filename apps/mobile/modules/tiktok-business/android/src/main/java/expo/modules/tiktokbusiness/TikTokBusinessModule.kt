package expo.modules.tiktokbusiness

import com.tiktok.TikTokBusinessSdk
import com.tiktok.appevents.base.EventName
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Minimal bridge to TikTok's official App Events SDK, for TikTok ads install
 * attribution and in-app event optimization. Android only.
 */
class TikTokBusinessModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("TikTokBusiness")

    // appId: the Android app ID registered in TikTok Events Manager.
    // ttAppId: TikTok's app ID for it. appSecret: the Events Manager app
    // secret, which TikTok expects the client SDK to carry.
    AsyncFunction("initialize") { appId: String, ttAppId: String, appSecret: String, debug: Boolean, promise: Promise ->
      if (TikTokBusinessSdk.isInitialized()) {
        promise.resolve(null)
        return@AsyncFunction
      }
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      val config = TikTokBusinessSdk.TTConfig(context.applicationContext, appSecret)
        .setAppId(appId)
        .setTTAppId(ttAppId)
        .disableAutoIapTrack()
      if (debug) config.openDebugMode().setLogLevel(TikTokBusinessSdk.LogLevel.DEBUG)
      TikTokBusinessSdk.initializeSdk(config, object : TikTokBusinessSdk.TTInitCallback {
        override fun success() {
          promise.resolve(null)
        }

        override fun fail(code: Int, msg: String) {
          promise.reject("ERR_TIKTOK_INIT", "TikTok SDK init failed ($code): $msg", null)
        }
      })
    }

    // Standard events only (Registration, SpendCredits, Login...): those are
    // what TikTok ads can optimize for. Unknown names are ignored.
    Function("track") { name: String ->
      if (!TikTokBusinessSdk.isInitialized()) return@Function
      val event = EventName.values().find { it.toString() == name } ?: return@Function
      TikTokBusinessSdk.trackTTEvent(event)
    }
  }
}
