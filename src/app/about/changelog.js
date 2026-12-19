'use client'

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { usePreferences } from '@/components/preferences'

export function Changelog({ initial, loadAction }) {
  const { t } = usePreferences()
  const [{ items, more }, setPage] = useState(initial)
  const [open, setOpen] = useState(null)
  const [status, setStatus] = useState('idle')

  async function append() {
    setStatus('loading')
    try {
      const next = await loadAction(items.at(-1).slug)
      const seen = new Set(items.map(item => item.slug))
      setPage({ items: [...items, ...next.items.filter(item => !seen.has(item.slug))], more: next.more })
      setStatus('idle')
    } catch {
      setStatus('error')
    }
  }

  return (
    <section aria-labelledby="changelog">
      <h2 id="changelog" className="mb-2 mt-6 scroll-mt-20"><a href="#changelog">{t('changelog')}</a></h2>
      {items.map(({ slug, title, date, contentLocale, body }) => {
        const expanded = open === slug
        return (
          <div key={slug} lang={contentLocale}>
            <button type="button" aria-expanded={expanded} aria-controls={slug}
              onClick={() => setOpen(expanded ? null : slug)}
              className="group flex w-full cursor-pointer items-center gap-3 py-3 text-left text-sm sm:gap-4">
              <time dateTime={date} className="shrink-0 tabular-nums text-gray-500 dark:text-zinc-400">
                {date.slice(0, 10).replaceAll('-', '.')}
              </time>
              <span className="min-w-0 flex-1 break-words">{title}</span>
              <ChevronDown aria-hidden="true" size={15} className="shrink-0 text-gray-500 transition-transform duration-200 group-aria-expanded:rotate-180 motion-reduce:transition-none dark:text-zinc-400" />
            </button>
            <div id={slug} inert={!expanded} aria-hidden={!expanded}
              className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
              <div className="min-h-0 overflow-hidden text-sm leading-relaxed [&_h3:first-child]:mt-1">{body}</div>
            </div>
          </div>
        )
      })}
      {more && (
        <button type="button" onClick={append} disabled={status === 'loading'}
          className="flex cursor-pointer items-center gap-1 py-3 text-sm text-gray-500 dark:text-zinc-400">
          {t(status === 'error' ? 'retry' : status === 'loading' ? 'loading' : 'moreUpdates')}
          <ChevronDown size={14} aria-hidden="true" />
        </button>
      )}
    </section>
  )
}
