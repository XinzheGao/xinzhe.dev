'use client'

import { FolderIcon, ChevronRightIcon } from 'lucide-react'
import { usePreferences } from '@/components/preferences'

export function SeriesLabel({ folder }) {
  const { locale } = usePreferences()
  const count = folder.members.length
  const label = locale === 'en' ? count + (count === 1 ? ' post' : ' posts') : count + (locale === 'ja' ? '件' : ' 篇')
  return (
    <span className="flex items-center gap-2">
      <FolderIcon size={16} className="shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 break-words">{folder.title}</span>
      <span className="shrink-0 text-xs font-normal text-gray-500 dark:text-zinc-400">{label}</span>
      <ChevronRightIcon size={14} className="shrink-0" aria-hidden="true" />
    </span>
  )
}
