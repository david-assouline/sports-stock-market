import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.sportystocks.twa',
  appName: 'Sporty Stocks',
  server: {
    url: 'https://www.sportystocks.com',
    startPath: '/dashboard',
    cleartext: false,
    allowNavigation: ['sportystocks.com', 'www.sportystocks.com'],
    androidScheme: 'https',
  },
  ios: {
    scheme: 'Sporty Stocks',
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#000000',
      overlay: false,
    },
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: '#ffffff',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
      splashFullScreen: true,
      splashImmersive: true,
    },
  },
}

export default config
