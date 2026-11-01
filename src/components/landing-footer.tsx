import Image from 'next/image'
import Link from 'next/link'
import { IconBrandDiscord, IconBrandInstagram } from '@tabler/icons-react'

import { GetAppButtons } from '@/components/marketing/get-app-buttons'

const LINK_GROUPS = [
  {
    title: 'Game',
    links: [
      { href: '/how-to-play', label: 'How to play' },
      { href: '/teams', label: 'Teams' },
      { href: '/compare', label: 'Compare teams' },
      { href: '/movers', label: "Today's movers" },
      { href: '/champions', label: 'Champions' },
    ],
  },
  {
    title: 'Learn',
    links: [
      { href: '/learn', label: 'Learn trading' },
      { href: '/glossary', label: 'Glossary' },
      { href: '/about', label: 'About' },
    ],
  },
  {
    title: 'Sports',
    links: [
      { href: '/teams/football', label: 'Football' },
      { href: '/teams/basketball', label: 'Basketball' },
      { href: '/teams/hockey', label: 'Hockey' },
      { href: '/teams/baseball', label: 'Baseball' },
    ],
  },
  {
    title: 'Company',
    links: [
      { href: '/contact', label: 'Contact' },
      { href: '/privacy', label: 'Privacy policy' },
      { href: '/terms', label: 'Terms of service' },
      { href: '/delete-account', label: 'Delete account' },
    ],
  },
]

const SOCIAL_LINKS = [
  {
    href: 'https://www.instagram.com/sporty.stocks/',
    label: 'Instagram',
    Icon: IconBrandInstagram,
  },
  {
    href: 'https://discord.gg/qbkTBECT',
    label: 'Discord',
    Icon: IconBrandDiscord,
  },
]

/** Shared site footer: logo lockup + tagline, store buttons, sitemap, disclaimer. */
export function LandingFooter() {
  return (
    <footer className="w-full border-t border-border bg-background pb-[var(--safe-area-bottom)]">
      <div className="mx-auto w-full max-w-6xl px-6 py-12">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex flex-col gap-4">
            <Link
              href="/"
              className="flex min-h-11 items-center gap-2.5 self-start"
              aria-label="Sporty Stocks home"
            >
              <Image
                src="/assets/green-logo.svg"
                alt=""
                width={30}
                height={30}
              />
              <span className="text-lg font-bold tracking-[-0.035em]">
                Sporty Stocks
              </span>
            </Link>
            <p className="text-2xl font-extrabold leading-none tracking-[-0.045em]">
              Your teams. Your portfolio.
            </p>
            <div className="flex gap-1">
              {SOCIAL_LINKS.map(({ href, label, Icon }) => (
                <a
                  key={href}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-text-2 hover:bg-surface hover:text-foreground"
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {label}
                </a>
              ))}
            </div>
          </div>
          <GetAppButtons className="lg:w-auto" />
        </div>

        <nav
          aria-label="Footer"
          className="mt-10 grid grid-cols-2 gap-8 sm:grid-cols-4"
        >
          {LINK_GROUPS.map((group) => (
            <div key={group.title}>
              <h2 className="mb-2 font-mono text-xs uppercase tracking-[0.12em] text-text-3">
                {group.title}
              </h2>
              <ul className="text-sm">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="inline-flex min-h-11 items-center text-text-2 hover:text-foreground hover:underline"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <p className="mt-10 border-t border-border pt-6 text-xs text-text-3">
          Sporty Stocks is a free game. Everything is played with Sporty Coins
          (SC), with nothing to deposit or withdraw. Prices are based on public
          championship odds.
        </p>
      </div>
    </footer>
  )
}
