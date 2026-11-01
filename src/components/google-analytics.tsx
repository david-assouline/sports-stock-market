import Script from 'next/script'

export function GoogleAnalytics() {
  const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID

  // The ID is set for every Vercel environment; only production traffic
  // belongs in the GA4 property (local dev and previews stay out).
  if (!measurementId || process.env.VERCEL_ENV !== 'production') {
    return null
  }

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
        strategy="afterInteractive"
      />
      <Script id="google-analytics" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', '${measurementId}');
          // Install-button clicks, by store; GA adds the page they came from.
          document.addEventListener('click', function (e) {
            var a = e.target.closest && e.target.closest('a[data-store]');
            if (a) gtag('event', 'store_click', { store: a.dataset.store });
          });
        `}
      </Script>
    </>
  )
}
