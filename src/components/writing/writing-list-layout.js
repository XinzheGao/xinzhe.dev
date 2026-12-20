'use client'

import { stableKey } from '@/lib/writing-routes.mjs'
import { usePathname } from 'next/navigation'
import { ChevronLeftIcon } from 'lucide-react'
import Link from '@/components/locale-link'
import { splitLocale } from '@/lib/locale-routing.mjs'
import { groupWriting, seriesSlug } from '@/lib/series.mjs'
import { usePreferences } from '@/components/preferences'

import { WritingLink } from '@/components/writing-link'
import { useViewData } from '@/hooks/useViewData'
import { cn } from '@/lib/utils'

export const WritingListLayout = ({ list, isMobile, basePath = '/writing' }) => {
  const { t, locale } = usePreferences()
  const path = splitLocale(usePathname()).pathname
  const writing = basePath === '/writing'
  const { entries, folders } = groupWriting(writing ? list : [], locale)
  const current = list.find(post => path === '/writing/' + post.slug)
  const folder = folders.get(path.slice('/writing/'.length)) || folders.get(seriesSlug(current?.series))
  const rows = writing ? folder?.members ?? entries : list
  const emptyKey =
    { '/writing': 'emptyWriting', '/thoughts': 'emptyThoughts', '/projects': 'emptyProjects' }[basePath] ||
    'emptyWriting'
  const viewData = useViewData(undefined, basePath === '/writing')

  if (list.length === 0) {
    return (
      <p className={cn('text-sm text-gray-500 dark:text-zinc-400', isMobile ? 'px-6 py-8' : 'p-3')}>{t(emptyKey)}</p>
    )
  }

  return (
    <div className={cn(isMobile ? 'mobile-entry-list' : 'flex flex-col gap-1 text-sm')}>
      {folder && !isMobile && (
        <Link href="/writing" className="flex items-center gap-1 p-2 text-gray-500 hover:underline dark:text-zinc-400">
          <ChevronLeftIcon size={16} aria-hidden="true" />
          {t('writing')} / {folder.title}
        </Link>
      )}
      {rows.map((post) => {
        const viewCount = viewData?.find((item) => item.slug === stableKey(post.slug))?.view_count
        return <WritingLink key={post.slug} post={post} viewCount={viewCount} isMobile={isMobile} basePath={basePath} />
      })}
    </div>
  )
}
