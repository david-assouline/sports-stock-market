import Link from 'next/link'

export function LandingFooter() {
  return (
    <footer className="w-full border-t bg-background">
      <div className="container mx-auto px-4 py-8">
        <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
          {/* Links */}
          <div></div>
          <div className="flex flex-wrap items-center justify-center gap-6 text-sm">
            {/*<Link*/}
            {/*  href="/contact"*/}
            {/*  className="text-muted-foreground transition-colors hover:text-foreground"*/}
            {/*>*/}
            {/*  Contact Us*/}
            {/*</Link>*/}
            <Link
              href="/privacy"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              Terms of Service
            </Link>
          </div>
          <div></div>
        </div>
      </div>
    </footer>
  )
}
