import { useEffect, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { TextField } from '@/components/form'
import { Icon } from '@/components/icon'
import { FollowButton, PlayerRow } from '@/components/player-row'
import { BackHeader, StateNote } from '@/components/ui'
import { usePlayerSearch } from '@/lib/social'
import { useTheme } from '@/theme/theme'

export default function PlayerSearchScreen() {
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')

  // Debounce: search once typing pauses.
  useEffect(() => {
    const t = setTimeout(() => setQuery(text.trim()), 250)
    return () => clearTimeout(t)
  }, [text])

  const results = usePlayerSearch(query)
  const ready = query.length >= 2
  const rows = ready ? (results.data ?? []) : []

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      automaticallyAdjustKeyboardInsets
      contentContainerStyle={{
        paddingTop: insets.top + 8,
        paddingHorizontal: 22,
        paddingBottom: insets.bottom + 24,
        gap: 16,
      }}
    >
      <BackHeader title="Find players" />
      <TextField
        value={text}
        onChangeText={setText}
        placeholder="Search by username"
        accessibilityLabel="Search players by username"
        leading={<Icon name="search" size={18} color={c.text3} />}
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        returnKeyType="search"
      />

      {ready && results.error ? (
        <StateNote
          error={results.error}
          onRetry={results.refresh}
          retrying={results.refreshing}
          stale={results.data !== undefined}
        />
      ) : null}
      {!ready ? (
        <StateNote empty="Type at least 2 letters of a username." />
      ) : !results.data && !results.error ? (
        <StateNote loading />
      ) : !results.data ? null : rows.length === 0 ? (
        <StateNote empty={`No players match “${query}”.`} />
      ) : (
        <View style={{ gap: 4 }}>
          {rows.map((p) => (
            <PlayerRow
              avatarKey={p.avatarKey}
              key={p.userId}
              userId={p.userId}
              username={p.username}
              trailing={
                <FollowButton
                  userId={p.userId}
                  username={p.username}
                  following={p.isFollowing}
                />
              }
            />
          ))}
        </View>
      )}
    </ScrollView>
  )
}
