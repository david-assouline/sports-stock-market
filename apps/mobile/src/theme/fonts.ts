import {
  MartianMono_400Regular,
  MartianMono_500Medium,
} from '@expo-google-fonts/martian-mono'
import {
  Onest_400Regular,
  Onest_500Medium,
  Onest_600SemiBold,
  Onest_700Bold,
  Onest_800ExtraBold,
} from '@expo-google-fonts/onest'
// Google's sign-in branding requires Roboto Medium on its button.
import { Roboto_500Medium } from '@expo-google-fonts/roboto/500Medium'

/** Passed to useFonts in the root layout. Keys are the fontFamily names. */
export const fontAssets = {
  Onest_400Regular,
  Onest_500Medium,
  Onest_600SemiBold,
  Onest_700Bold,
  Onest_800ExtraBold,
  MartianMono_400Regular,
  MartianMono_500Medium,
  Roboto_500Medium,
}

export type Weight = '400' | '500' | '600' | '700' | '800'

/** React Native picks custom fonts by family name, not fontWeight. */
export function sansFamily(weight: Weight): string {
  switch (weight) {
    case '500':
      return 'Onest_500Medium'
    case '600':
      return 'Onest_600SemiBold'
    case '700':
      return 'Onest_700Bold'
    case '800':
      return 'Onest_800ExtraBold'
    default:
      return 'Onest_400Regular'
  }
}

export function monoFamily(weight: Weight): string {
  return weight === '400' ? 'MartianMono_400Regular' : 'MartianMono_500Medium'
}
