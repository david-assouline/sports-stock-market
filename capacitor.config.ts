import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.sportystocks.twa',
  appName: 'Sporty Stocks',
  server: {
    url: 'https://sportystocks.com',
    cleartext: false,
  },
  ios: {
    scheme: 'Sporty Stocks',
  },
  android: {
    allowMixedContent: false,
  },
}

export default config
