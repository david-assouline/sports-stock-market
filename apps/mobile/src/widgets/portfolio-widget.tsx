import { HStack, Spacer, Text, VStack } from '@expo/ui/swift-ui'
import {
  font,
  foregroundStyle,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  padding,
} from '@expo/ui/swift-ui/modifiers'
import { createWidget } from 'expo-widgets'

export interface PortfolioWidgetProps {
  /** Portfolio value, already formatted as Sporty Coins ("1,240.50"). */
  value: string
  /** Today's change, formatted with its sign ("+3.20%"). */
  change: string
  up: boolean
  streak: number
  giftReady: boolean
}

/**
 * Home screen widget: portfolio value, today's change, streak, and a nudge
 * when today's free share is waiting. Runs in the widget extension, so every
 * value it uses must live inside the function.
 */
const PortfolioWidget = (props: PortfolioWidgetProps) => {
  'widget'
  const gain = '#1A7F36'
  const loss = '#C2410C'
  const muted = '#5D6270'
  return (
    <VStack alignment="leading" modifiers={[padding({ all: 4 })]}>
      <Text
        modifiers={[
          font({ textStyle: 'caption2', weight: 'semibold' }),
          foregroundStyle(muted),
        ]}
      >
        SPORTY STOCKS
      </Text>
      <Spacer />
      <Text
        modifiers={[
          font({ size: 26, weight: 'bold' }),
          monospacedDigit(),
          lineLimit(1),
          minimumScaleFactor(0.6),
        ]}
      >
        {props.value}
      </Text>
      <Text
        modifiers={[
          font({ textStyle: 'subheadline', weight: 'semibold' }),
          monospacedDigit(),
          foregroundStyle(props.up ? gain : loss),
        ]}
      >
        {props.change} today
      </Text>
      <Spacer />
      <HStack>
        <Text
          modifiers={[
            font({ textStyle: 'caption', weight: 'semibold' }),
            monospacedDigit(),
          ]}
        >
          {`🔥 ${props.streak}`}
        </Text>
        <Spacer />
        {props.giftReady ? (
          <Text modifiers={[font({ textStyle: 'caption', weight: 'bold' })]}>
            🎁 Ready
          </Text>
        ) : null}
      </HStack>
    </VStack>
  )
}

export default createWidget('PortfolioWidget', PortfolioWidget)
