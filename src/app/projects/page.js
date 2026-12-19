import { metadata as buildMetadata } from '@/lib/identity'
import { Text } from '@/components/preferences'
import { Suspense } from 'react'

import { ScrollArea } from '@/components/scroll-area'
import { FloatingHeader } from '@/components/floating-header'
import { LoadingSpinner } from '@/components/loading-spinner'
import { WritingListLayout } from '@/components/writing/writing-list-layout'
import { getPageSeo, getAllProjects } from '@/lib/content'
import { getSortedPosts } from '@/lib/utils'

async function fetchData() {
  const allPosts = await getAllProjects()
  return { allPosts }
}

export default async function Projects() {
  const { allPosts } = await fetchData()
  const sortedPosts = getSortedPosts(allPosts)

  return (
    <ScrollArea className="flex flex-col lg:hidden">
      <FloatingHeader backHref="/" title={<Text id="projects" />} />
      <Suspense fallback={<LoadingSpinner />}>
        <WritingListLayout basePath="/projects" list={sortedPosts} isMobile />
      </Suspense>
    </ScrollArea>
  )
}

export async function generateMetadata() {
  const page = await getPageSeo('projects')
  if (!page) return null
  return buildMetadata('/projects', page.seo)
}
