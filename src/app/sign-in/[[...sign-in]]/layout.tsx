import type { Metadata } from 'next'

// Sign-in is admin-only now (players sign in inside the mobile app), so keep it
// out of search results and free of marketing chrome.
export const metadata: Metadata = {
  title: 'Sign in',
  robots: { index: false, follow: false },
}

export default function SignInLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
