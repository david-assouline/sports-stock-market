// Accounts start with a generated handle like user_1a786513472f4d6 until the
// player picks one. Show those as "Player 1A78" instead of the raw id.
const GENERATED = /^user_([0-9a-f]{4})[0-9a-f]{11}$/

export function playerName(username: string | null | undefined): string {
  if (!username) return 'player'
  const match = GENERATED.exec(username)
  return match?.[1] ? `Player ${match[1].toUpperCase()}` : username
}
