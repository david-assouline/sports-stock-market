import { radius } from '@sporty/brand'
import { useState, type ReactNode, type Ref } from 'react'
import {
  ActivityIndicator,
  Pressable,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native'

import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { sansFamily } from '@/theme/fonts'
import { useTheme } from '@/theme/theme'

const FIELD_HEIGHT = 52
const BUTTON_HEIGHT = 52

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  /** Visible overline above the field; also the default spoken label. */
  label?: string
  /** Shown under the field in loss color, with a red ring when unfocused. */
  error?: string | null
  /** Quiet helper text under the field when there is no error. */
  hint?: string | null
  /** Element inside the field before the text (e.g. a search icon). */
  leading?: ReactNode
  /** Element inside the field after the text (e.g. a show-password toggle). */
  trailing?: ReactNode
  ref?: Ref<TextInput>
  /** Outer container style (layout only). */
  style?: StyleProp<ViewStyle>
}

/** Brand text field: surface fill, button radius, ink focus ring. */
export function TextField({
  label,
  error,
  hint,
  leading,
  trailing,
  ref,
  style,
  multiline,
  onFocus,
  onBlur,
  accessibilityLabel,
  accessibilityHint,
  ...rest
}: TextFieldProps) {
  const { c, mode } = useTheme()
  const [focused, setFocused] = useState(false)
  const message = error || hint
  return (
    <View style={[{ gap: 8 }, style]}>
      {label ? (
        <Text variant="overline" color={c.text3}>
          {label}
        </Text>
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: multiline ? 'flex-start' : 'center',
          height: multiline ? undefined : FIELD_HEIGHT,
          minHeight: multiline ? 110 : FIELD_HEIGHT,
          gap: 10,
          paddingHorizontal: 14,
          borderRadius: radius.button,
          borderWidth: 2,
          borderColor: focused ? c.text : error ? c.loss : 'transparent',
          backgroundColor: c.surface,
        }}
      >
        {leading}
        <TextInput
          keyboardAppearance={mode}
          selectionColor={c.text}
          placeholderTextColor={c.text3}
          {...rest}
          ref={ref}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          accessibilityLabel={accessibilityLabel ?? label}
          accessibilityHint={accessibilityHint ?? (error || undefined)}
          onFocus={(e) => {
            setFocused(true)
            onFocus?.(e)
          }}
          onBlur={(e) => {
            setFocused(false)
            onBlur?.(e)
          }}
          style={{
            flex: 1,
            alignSelf: 'stretch',
            paddingVertical: multiline ? 14 : 0,
            fontFamily: sansFamily('400'),
            fontSize: 16,
            lineHeight: multiline ? 24 : undefined,
            color: c.text,
          }}
        />
        {trailing}
      </View>
      {message ? (
        <Text
          variant="caption"
          color={error ? c.loss : c.text3}
          accessibilityLiveRegion="polite"
        >
          {message}
        </Text>
      ) : null}
    </View>
  )
}

/** Password field with a show/hide toggle. */
export function PasswordField(
  props: Omit<TextFieldProps, 'secureTextEntry' | 'trailing'>
) {
  const { c } = useTheme()
  const [visible, setVisible] = useState(false)
  return (
    <TextField
      autoCapitalize="none"
      autoCorrect={false}
      spellCheck={false}
      {...props}
      secureTextEntry={!visible}
      trailing={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={visible ? 'Hide password' : 'Show password'}
          onPress={() => setVisible((v) => !v)}
          hitSlop={4}
          style={{
            width: 44,
            height: 44,
            marginRight: -8,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name={visible ? 'eye-off' : 'eye'} size={20} color={c.text2} />
        </Pressable>
      }
    />
  )
}

export const MIN_PASSWORD = 8

/** Live "how many more characters" hint for new passwords. */
export function passwordLengthHint(password: string): {
  text: string
  short: boolean
} {
  const missing = MIN_PASSWORD - password.length
  if (password.length === 0)
    return { text: `Use at least ${MIN_PASSWORD} characters.`, short: false }
  if (missing > 0)
    return {
      text: `Add ${missing} more ${missing === 1 ? 'character' : 'characters'} (${MIN_PASSWORD} minimum).`,
      short: true,
    }
  return { text: 'Minimum password length met.', short: false }
}

export type ButtonVariant = 'primary' | 'secondary' | 'destructive' | 'plain'

/**
 * Brand button. Primary is ink (never green); secondary is a surface fill;
 * destructive is loss-tinted; plain is a bare text button.
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  busy = false,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
  style,
}: {
  label: string
  onPress: () => void
  variant?: ButtonVariant
  busy?: boolean
  disabled?: boolean
  accessibilityLabel?: string
  accessibilityHint?: string
  /** Outer layout only (flex, alignSelf, margins). */
  style?: StyleProp<ViewStyle>
}) {
  const { c } = useTheme()
  const off = disabled || busy
  const bg = {
    primary: c.ink,
    secondary: c.surface,
    destructive: c.lossSoft,
    plain: 'transparent',
  }[variant]
  const fg = {
    primary: c.onInk,
    secondary: c.text,
    destructive: c.loss,
    plain: c.text2,
  }[variant]
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: BUTTON_HEIGHT,
          paddingHorizontal: 20,
          borderRadius: radius.button,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled && !busy ? 0.45 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text variant="label" weight="700" color={fg} numberOfLines={1}>
          {label}
        </Text>
      )}
    </Pressable>
  )
}
