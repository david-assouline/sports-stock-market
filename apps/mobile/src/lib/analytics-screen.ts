/** Fixed names only: raw URLs may contain player IDs, invite codes or auth tokens. */
export function analyticsScreen(pathname: string): string | null {
  const screens: Record<string, string> = {
    '/': 'home',
    '/market': 'market',
    '/shop': 'shop',
    '/ranks': 'ranks',
    '/profile': 'profile',
    '/trade': 'trade',
    '/activity': 'activity',
    '/achievements': 'achievements',
    '/album': 'album',
    '/draft': 'draft',
    '/edit-profile': 'edit_profile',
    '/feedback': 'feedback',
    '/onboarding': 'onboarding',
    '/sign-in': 'sign_in',
    '/forgot-password': 'forgot_password',
    '/reset-password': 'reset_password',
    '/account-loading': 'account_loading',
    '/auth/callback': 'auth_callback',
    '/players/search': 'player_search',
    '/players/invite': 'invite_friends',
    '/players/report': 'report_player',
    '/first-team': 'first_team',
    '/market-activity': 'market_activity',
    '/recap': 'weekly_recap',
    '/groups/new': 'new_group',
    '/gameday': 'game_day',
  }
  if (Object.hasOwn(screens, pathname)) return screens[pathname] ?? null
  if (/^\/team\/[^/]+$/.test(pathname)) return 'team'
  if (/^\/groups\/[^/]+$/.test(pathname)) return 'group'
  if (/^\/wrapped\/[^/]+$/.test(pathname)) return 'season_wrapped'
  if (/^\/playoffs\/[^/]+$/.test(pathname)) return 'playoffs'
  if (/^\/players\/[^/]+$/.test(pathname)) return 'player_profile'
  if (/^\/i\/[^/]+$/.test(pathname)) return 'invite_link'
  return null
}
