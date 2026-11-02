import { formatPercent, radius } from '@sporty/brand'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Alert, Pressable, Switch, View } from 'react-native'

import { Coins } from '@/components/coin'
import { HoldingsRing } from '@/components/holdings-ring'
import { NotificationSettings } from '@/components/notification-settings'
import { Icon } from '@/components/icon'
import { Text } from '@/components/text'
import { PerformanceCard } from '@/components/performance-card'
import { ProfileHeader } from '@/components/profile-header'
import { Screen, Segmented, StateNote } from '@/components/ui'
import { deleteAccount, signOut, useAuth } from '@/lib/auth'
import { usePortfolio } from '@/lib/queries'
import { useInvestingSummary } from '@/lib/investing'
import { useGame } from '@/lib/game'
import { useSoundSetting } from '@/lib/reel-sound'
import { useTheme } from '@/theme/theme'
import { GuestGate } from '@/components/guest-gate'
import { InviteCard } from '@/components/invite-card'

const APPEARANCE = ['Light', 'Dark'] as const

export default function ProfileRoute() {
  const { session } = useAuth()
  if (session) return <ProfileScreen />
  return (
    <GuestGate
      title="Profile"
      icon="profile"
      detail="Create a free account to keep your teams and your streak."
      returnTo="/profile"
    />
  )
}

function ProfileScreen() {
  const { c, mode, setMode } = useTheme()
  const [sounds, setSounds] = useSoundSetting()
  const { refreshProfile } = useAuth()
  const portfolio = usePortfolio()
  const investing = useInvestingSummary()
  const game = useGame()
  const rewardTotal = game.data?.earned
  const refreshPortfolio = portfolio.refresh
  useEffect(() => {
    if (rewardTotal !== undefined) void refreshPortfolio()
  }, [rewardTotal, refreshPortfolio])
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
    <Screen
      refreshing={portfolio.refreshing || investing.refreshing}
      onRefresh={() =>
        Promise.all([
          portfolio.refresh(),
          investing.refresh(),
          refreshProfile(),
        ])
      }
    >
      <ProfileHeader />

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/edit-profile')}
        style={{ minHeight: 48, justifyContent: 'center' }}
      >
        <Text variant="label" weight="700">
          Edit profile
        </Text>
      </Pressable>

      <StateNote
        loading={portfolio.loading}
        error={portfolio.error}
        onRetry={() => void portfolio.refresh()}
        retrying={portfolio.refreshing}
        stale={portfolio.data !== undefined}
      />

      {p ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View
            style={{
              flex: 1,
              borderRadius: radius.card,
              backgroundColor: c.surface,
              padding: 16,
              gap: 4,
            }}
          >
            <Text variant="overline" color={c.text3}>
              Portfolio
            </Text>
            <Coins value={p.total} decimals={2} variant="headline" />
          </View>
          <View
            style={{
              flex: 1,
              borderRadius: radius.card,
              backgroundColor: c.surface,
              padding: 16,
              gap: 4,
            }}
          >
            <Text variant="overline" color={c.text3}>
              Return
            </Text>
            <Text
              variant="headline"
              color={
                p.total > p.profile.deposits
                  ? c.gain
                  : p.total < p.profile.deposits
                    ? c.loss
                    : c.text
              }
            >
              {formatPercent(
                p.profile.deposits > 0
                  ? ((p.total - p.profile.deposits) / p.profile.deposits) * 100
                  : 0
              )}
            </Text>
          </View>
        </View>
      ) : null}

      {p ? (
        <HoldingsRing
          holdings={p.holdings.flatMap((h) =>
            h.team
              ? [
                  {
                    teamId: h.teamId,
                    ticker: h.team.ticker,
                    league: h.team.league,
                    color: h.team.color,
                    secondary: h.team.secondaryColor,
                    teamName: h.team.teamName,
                    value: h.value,
                  },
                ]
              : []
          )}
        />
      ) : null}

      {p ? (
        <PerformanceCard
          balance={p.balance}
          invested={p.total - p.balance}
          cost={p.holdings.reduce((sum, h) => sum + h.totalCost, 0)}
          realized={investing}
        />
      ) : null}

      <InviteCard />

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/achievements')}
        style={{
          minHeight: 54,
          padding: 16,
          borderRadius: radius.card,
          backgroundColor: c.surface,
        }}
      >
        <Text variant="label" weight="700">
          Streaks, challenges &amp; badges →
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/album')}
        style={{
          minHeight: 54,
          padding: 16,
          borderRadius: radius.card,
          backgroundColor: c.surface,
        }}
      >
        <Text variant="label" weight="700">
          Season album →
        </Text>
      </Pressable>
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
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text variant="label" style={{ flex: 1 }}>
            Sounds
          </Text>
          <Switch
            value={sounds}
            trackColor={{ true: c.ink }}
            onValueChange={setSounds}
            accessibilityLabel="Sounds"
          />
        </View>
      </View>
      <NotificationSettings />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Send feedback"
        onPress={() => router.push('/feedback')}
        style={{
          minHeight: 56,
          padding: 16,
          borderRadius: radius.button,
          backgroundColor: c.surface,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Text variant="label" weight="700">
          Send feedback
        </Text>
        <Icon name="chevron-right" size={18} color={c.text3} />
      </Pressable>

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
