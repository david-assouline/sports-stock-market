import { radius } from '@sporty/brand'
import { ActionSheetIOS, Alert, Platform, Pressable } from 'react-native'
import Svg, { Circle } from 'react-native-svg'

import { useTheme } from '@/theme/theme'

/** "…" button for a player profile: Report, and Block or Unblock. */
export function PlayerMenu({
  username,
  blocked,
  busy,
  onReport,
  onToggleBlock,
  onColor = false,
}: {
  username: string
  blocked: boolean
  busy: boolean
  onReport: () => void
  onToggleBlock: () => void
  /** On a team-colored header: translucent white button, white dots. */
  onColor?: boolean
}) {
  const { c, mode } = useTheme()
  const dot = onColor ? '#FFFFFF' : c.text
  const blockLabel = blocked ? 'Unblock player' : 'Block player'

  const open = () => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: username,
          options: ['Report player', blockLabel, 'Cancel'],
          destructiveButtonIndex: 1,
          cancelButtonIndex: 2,
          userInterfaceStyle: mode,
        },
        (index) => {
          if (index === 0) onReport()
          if (index === 1) onToggleBlock()
        }
      )
      return
    }
    Alert.alert(
      username,
      undefined,
      [
        { text: 'Report player', onPress: onReport },
        { text: blockLabel, style: 'destructive', onPress: onToggleBlock },
        { text: 'Cancel', style: 'cancel' },
      ],
      { cancelable: true }
    )
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`More options for ${username}`}
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      onPress={open}
      style={{
        width: 44,
        height: 44,
        borderRadius: radius.pill,
        backgroundColor: onColor ? 'rgba(255,255,255,0.18)' : c.surface,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: busy ? 0.45 : 1,
      }}
    >
      <Svg width={20} height={20} viewBox="0 0 24 24">
        <Circle cx={5} cy={12} r={1.8} fill={dot} />
        <Circle cx={12} cy={12} r={1.8} fill={dot} />
        <Circle cx={19} cy={12} r={1.8} fill={dot} />
      </Svg>
    </Pressable>
  )
}
