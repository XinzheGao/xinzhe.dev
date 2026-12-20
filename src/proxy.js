import { publicSlug, stableKey } from '@/lib/writing-routes.mjs'
import { NextResponse } from 'next/server'
import { splitLocale } from '@/lib/locale-routing.mjs'

export function proxy(request, event) {
  const { locale, pathname } = splitLocale(request.nextUrl.pathname)
  if (request.nextUrl.pathname === '/zh-CN' || request.nextUrl.pathname.startsWith('/zh-CN/')) {
    const canonical = new URL(request.url)
    canonical.pathname = pathname
    return NextResponse.redirect(canonical, 308)
  }
  const writingSlug = pathname.match(/^\/writing\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/)?.[1]

  if (writingSlug && publicSlug(writingSlug) !== writingSlug) {
    const target = new URL(request.url)
    target.pathname = target.pathname.replace(/[^/]+\/?$/, publicSlug(writingSlug))
    return NextResponse.redirect(target, 308)
  }

  async function sendAnalytics() {
    const url = new URL('/api/increment-views', request.url)
    url.searchParams.set('slug', stableKey(writingSlug))

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      })

      if (res.status !== 200) console.error('Failed to send analytics', res)
    } catch (error) {
      console.error('Error sending analytics', error)
    }
  }

  if (
    writingSlug &&
    request.method === 'GET' &&
    !/XinzheSiteCheck/.test(request.headers.get('user-agent') || '') &&
    process.env.SUPABASE_URL &&
    process.env.SUPABASE_SERVICE_ROLE_KEY &&
    !request.headers.has('next-router-prefetch') &&
    !request.headers.has('next-router-segment-prefetch') &&
    !/prefetch/i.test(request.headers.get('purpose') || '') &&
    !/prefetch/i.test(request.headers.get('sec-purpose') || '')
  ) {
    event.waitUntil(sendAnalytics())
  }

  // An absent locale header already means Chinese. Never trust a supplied one.
  if (locale === 'zh-CN' && !request.headers.has('x-site-locale')) return NextResponse.next()
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-site-locale', locale)
  if (pathname !== request.nextUrl.pathname) {
    const destination = new URL(request.url)
    destination.pathname = pathname
    return NextResponse.rewrite(destination, { request: { headers: requestHeaders } })
  }
  return NextResponse.next({ request: { headers: requestHeaders } })
}

export const config = {
  matcher: [
    '/en/:path*',
    '/ja/:path*',
    '/zh-CN/:path*',
    '/writing/:slug',
    // Unprefixed pages only need locale handling when a client supplied the internal header.
    { source: '/((?!api|_next|assets|.*\\.).*)', has: [{ type: 'header', key: 'x-site-locale' }] }
  ]
}
