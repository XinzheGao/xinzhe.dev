import { metadata as buildMetadata, introduction, researchTitle } from '@/lib/identity'
import { getLocale } from '@/lib/locale-server'
import { IdentityData } from '@/components/identity-data'
import { TranslationNotice } from '@/components/preferences'
import { Text } from '@/components/preferences'
import { Suspense } from 'react'
import Link from '@/components/locale-link'

import { ScrollArea } from '@/components/scroll-area'
import { LoadingSpinner } from '@/components/loading-spinner'
import { WritingList } from '@/components/writing-list'
import { FloatingHeader } from '@/components/floating-header'
import { Button } from '@/components/ui/button.jsx'
import { getAllPostsWithReadingTime, getPage, getPageSeo } from '@/lib/content'
import { getSortedPosts } from '@/lib/utils'
import { SITE } from '@/lib/site'
import { NotionContent } from '@/components/notion-content'

async function fetchData() {
  const [allPosts, home] = await Promise.all([getAllPostsWithReadingTime(), getPage('home')])
  return { allPosts, home }
}

export default async function Home() {
  const { allPosts, home } = await fetchData()
  const locale = await getLocale()
  const sortedPosts = getSortedPosts(allPosts)

  return (
    <ScrollArea className="flex flex-col" hasScrollTitle>
      <IdentityData path="/" title="Xinzhe" />
      <FloatingHeader scrollTitle={SITE.shortName} />
      <div className="content-wrapper magazine-home">
        <div className="content lg:max-w-3xl">
          <TranslationNotice missing={home?.translationMissing} />
          <div lang={home?.contentLocale}>
            <NotionContent content={introduction(home?.content)} />
          </div>
          <p className="mt-3">
            <Link className="underline underline-offset-4" href="/research">{researchTitle(locale)} →</Link>
          </p>
          <Button asChild variant="link" className="inline px-0">
            <Link href="/writing">
              <h2 className="mobile-section-heading mt-12 mb-2 lg:mt-8 lg:mb-4">
                <Text id="writing" />
              </h2>
            </Link>
          </Button>
          <Suspense fallback={<LoadingSpinner />}>
            <WritingList items={sortedPosts} />
          </Suspense>
        </div>
      </div>
    </ScrollArea>
  )
}

export async function generateMetadata() {
  const page = await getPageSeo('home')
  if (!page) return null
  return buildMetadata('/', page.seo)
}
