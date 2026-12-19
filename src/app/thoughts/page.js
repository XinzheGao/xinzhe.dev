import { metadata as buildMetadata } from '@/lib/identity'
import { Text } from '@/components/preferences'
import { Suspense } from 'react'

import { ScrollArea } from '@/components/scroll-area'
import { FloatingHeader } from '@/components/floating-header'
import { LoadingSpinner } from '@/components/loading-spinner'
import { WritingListLayout } from '@/components/writing/writing-list-layout'
import { getPageSeo, getAllThoughts } from '@/lib/content'
import { getSortedPosts } from '@/lib/utils'

async function fetchData() {
  const allPosts = await getAllThoughts()
  return { allPosts }
}

export default async function Thoughts() {
  const { allPosts } = await fetchData()
  const sortedPosts = getSortedPosts(allPosts)

  return (
    <ScrollArea className="flex flex-col lg:hidden">
      <FloatingHeader backHref="/" title={<Text id="thoughts" />} />
      <Suspense fallback={<LoadingSpinner />}>
        <WritingListLayout basePath="/thoughts" list={sortedPosts} isMobile />
      </Suspense>
    </ScrollArea>
  )
}

export async function generateMetadata() {
  const page = await getPageSeo('thoughts')
  if (!page) return null
  return buildMetadata('/thoughts', page.seo)
}
