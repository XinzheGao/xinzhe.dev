import { notFound } from 'next/navigation'
import { ScrollArea } from '@/components/scroll-area'
import { FloatingHeader } from '@/components/floating-header'
import { WritingListLayout } from '@/components/writing/writing-list-layout'
import { getAllPosts } from '@/lib/content'
import { getSortedPosts } from '@/lib/utils'
import { metadata } from '@/lib/identity'
import { getLocale } from '@/lib/locale-server'
import { groupWriting } from '@/lib/series.mjs'

async function getFolder(params) {
  const { id } = await params
  const list = getSortedPosts(await getAllPosts())
  const folder = groupWriting(list, await getLocale()).folders.get('series/' + id)
  if (!folder) notFound()
  return folder
}

export default async function Series({ params }) {
  const folder = await getFolder(params)
  return (
    <ScrollArea className="flex flex-col lg:hidden">
      <FloatingHeader backHref="/writing" title={folder.title} />
      <WritingListLayout list={folder.members} isMobile />
    </ScrollArea>
  )
}

export async function generateMetadata({ params }) {
  const folder = await getFolder(params)
  return metadata('/writing/' + folder.slug, { title: folder.title, description: folder.title })
}
