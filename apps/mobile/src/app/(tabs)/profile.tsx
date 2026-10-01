import { radius } from '@sporty/brand'
import { useState } from 'react'
import { ActivityIndicator, Alert, Pressable, View } from 'react-native'

import { Coins } from '@/components/coin'
import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { Screen, Segmented, StateNote } from '@/components/ui'
import { badges, gameLayer } from '@/data/mock'
import { deleteAccount, signOut, useAuth } from '@/lib/auth'
import { usePortfolio } from '@/lib/queries'
import { useTheme } from '@/theme/theme'

const APPEARANCE = ['Light', 'Dark'] as const

export default function ProfileScreen() {
  const { c, mode, setMode } = useTheme()
  const { session } = useAuth()
  const portfolio = usePortfolio()
  const p = portfolio.data
  const [deleting, setDeleting] = useState(false)

  const confirmDelete = () =>
    Alert.alert(
      'Delete your account?',
      'Your balance, teams, trade history and leaderboard spot are deleted for good. This can’t be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true)
            try {
              await deleteAccount()
            } catch (e) {
              setDeleting(false)
              Alert.alert(
                'Couldn’t delete your account',
                e instanceof Error ? e.message : 'Try again.'
              )
            }
          },
        },
      ]
    )

  return (
    <Screen refreshing={portfolio.refreshing} onRefresh={portfolio.refresh}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 32,
            backgroundColor: c.surface2,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text variant="title" weight="800" color={c.text2}>
            {(p?.profile.username ?? '?').slice(0, 1).toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="title" weight="800" numberOfLines={1}>
            {p?.profile.username ?? ' '}
          </Text>
          <Text variant="caption" color={c.text3} numberOfLines={1}>
            {session?.user.email ?? ''}
          </Text>
        </View>
      </View>

      <StateNote loading={portfolio.loading} error={portfolio.error} />

      {p ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View
            style={{
              flex: 1,
              borderRadius: 16,
              backgroundColor: c.surface,
              padding: 12,
              gap: 2,
            }}
          >
            <Text variant="caption" color={c.text3}>
              Portfolio
            </Text>
            <Coins value={Math.round(p.total)} variant="headline" />
          </View>
          <View
            style={{
              flex: 1,
              borderRadius: 16,
              backgroundColor: c.trophy,
              padding: 12,
              gap: 2,
            }}
          >
            <Text variant="caption" color={c.onTrophy}>
              Streak
            </Text>
            <Text variant="headline" color={c.onTrophy}>
              {gameLayer.streakDays}{' '}
              {gameLayer.streakDays === 1 ? 'day' : 'days'}
            </Text>
          </View>
        </View>
      ) : null}

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'baseline',
          justifyContent: 'space-between',
        }}
      >
        <Text variant="headline">Badges</Text>
        <Text variant="caption" color={c.text3}>
          Coming soon
        </Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 }}>
        {badges.map((b) => (
          <View
            key={b.id}
            style={{ width: '33.3%', alignItems: 'center', gap: 6 }}
          >
            <View
              style={{
                width: 72,
                height: 72,
                borderRadius: 22,
                backgroundColor: b.earned ? c.trophy : c.surface,
                borderWidth: b.earned ? 0 : 1.5,
                borderStyle: 'dashed',
                borderColor: c.text3,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon
                name={b.earned ? 'badge' : 'lock'}
                size={28}
                color={b.earned ? c.onTrophy : c.text3}
              />
            </View>
            <Text
              variant="caption"
              weight="600"
              color={b.earned ? c.text : c.text3}
              align="center"
            >
              {b.name}
            </Text>
          </View>
        ))}
      </View>

      <Text variant="headline">Settings</Text>
      <View
        style={{
          borderRadius: radius.card,
          backgroundColor: c.surface,
          padding: 16,
          gap: 12,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon
            name={mode === 'dark' ? 'moon' : 'sun'}
            size={20}
            color={c.text}
          />
          <Text variant="label" style={{ flex: 1 }}>
            Appearance
          </Text>
        </View>
        <Segmented
          options={APPEARANCE}
          value={mode === 'dark' ? 'Dark' : 'Light'}
          onChange={(v) => setMode(v === 'Dark' ? 'dark' : 'light')}
        />
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={signOut}
        style={{
          height: 52,
          borderRadius: radius.button,
          backgroundColor: c.surface,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text variant="label" weight="700">
          Sign out
        </Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        disabled={deleting}
        onPress={confirmDelete}
        style={{
          minHeight: 48,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {deleting ? (
          <ActivityIndicator color={c.loss} />
        ) : (
          <Text variant="label" weight="600" color={c.loss}>
            Delete account
          </Text>
        )}
      </Pressable>
    </Screen>
  )
}
