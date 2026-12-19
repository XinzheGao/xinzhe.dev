import '@/globals.css'
import { cookies, draftMode } from 'next/headers'
import Script from 'next/script'
import { Analytics } from '@vercel/analytics/next'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { JetBrains_Mono } from 'next/font/google'
import { EyeIcon } from 'lucide-react'

import { PreferencesProvider, Text } from '@/components/preferences'
import { normalizeTheme } from '@/lib/i18n.mjs'
import { getBrowserTheme } from '@/lib/browser-theme.mjs'

import { SideMenu } from '@/components/side-menu'
import { MenuContent } from '@/components/menu-content'
import { SITE } from '@/lib/site'
import { getSiteDescription } from '@/lib/content'
import { getLocale } from '@/lib/locale-server'
import { localePath } from '@/lib/locale-routing.mjs'
import { sharedTitle } from '@/app/shared-metadata'

const jetbrainsMono = JetBrains_Mono({
  preload: false,
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
  weight: ['variable']
})

export default async function RootLayout({ children }) {
  const { isEnabled } = await draftMode()
  const preferences = await cookies()
  const locale = await getLocale()
  const theme = normalizeTheme(preferences.get('site-theme')?.value)

  return (
    <html
      lang={locale}
      data-theme={theme}
      data-scroll-behavior="smooth"
      className={jetbrainsMono.variable}
      suppressHydrationWarning
    >
      <body>
        <Script id="image-interactions" strategy="beforeInteractive">
          {`(() => {
            function preventImageSave(event) {
              if (event.target instanceof Element && event.target.closest('img, svg image, canvas')) {
                event.preventDefault()
              }
            }
            document.addEventListener('contextmenu', preventImageSave, true)
            document.addEventListener('dragstart', preventImageSave, true)
          })()`}
        </Script>
        <PreferencesProvider initialLocale={locale} initialTheme={theme}>
          <div aria-hidden="true" className="safe-area-top" />
          <main vaul-drawer-wrapper="" className="min-h-dvh bg-white lg:h-dvh lg:overflow-hidden dark:bg-zinc-950">
            {isEnabled && (
              <div className="absolute right-0 bottom-0 left-0 z-50 flex h-12 w-full items-center justify-center bg-green-500 text-center text-sm font-medium text-white">
                <div className="flex items-center gap-2">
                  <EyeIcon size={16} />
                  <span>
                    <Text id="draft" />
                  </span>
                </div>
              </div>
            )}
            <div className="lg:flex">
              <SideMenu>
                <MenuContent />
              </SideMenu>
              <div className="flex min-w-0 flex-1">{children}</div>
            </div>
          </main>
          {process.env.NEXT_PUBLIC_TINYBIRD_TOKEN && (
            <Script
              src="https://unpkg.com/@tinybirdco/flock.js"
              data-host="https://api.tinybird.co"
              data-token={process.env.NEXT_PUBLIC_TINYBIRD_TOKEN}
            />
          )}
        </PreferencesProvider>
        {!isEnabled && process.env.VERCEL_ENV === 'production' && (
          <>
            <Analytics />
            <SpeedInsights />
          </>
        )}
      </body>
    </html>
  )
}

export async function generateMetadata() {
  const sharedDescription = await getSiteDescription()
  const hidden = (await draftMode()).isEnabled || process.env.VERCEL_ENV === 'preview'
  return {
    metadataBase: new URL(SITE.url),
    robots: {
      index: !hidden,
      follow: !hidden
    },
    title: sharedTitle,
    description: sharedDescription,
    openGraph: {
      title: sharedTitle,
      description: sharedDescription,
      alt: sharedTitle,
      type: 'website',
      url: localePath('/', await getLocale()),
      siteName: sharedTitle,
      locale: { 'zh-CN': 'zh_CN', en: 'en_US', ja: 'ja_JP' }[await getLocale()]
    },
    alternates: {
      canonical: '/'
    },
    twitter: {
      card: 'summary_large_image'
    },
    other: {
      pinterest: 'nopin'
    }
  }
}
export async function generateViewport() {
  const preferences = await cookies()
  return {
    ...getBrowserTheme(preferences.get('site-theme')?.value),
    width: 'device-width',
    viewportFit: 'cover',
    initialScale: 1
  }
}
