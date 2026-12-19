import { Suspense } from 'react'
import { Changelog } from './changelog'
import { metadata as buildMetadata, introduction } from '@/lib/identity'
import { IdentityData } from '@/components/identity-data'
import { TranslationNotice } from '@/components/preferences'
import { Text } from '@/components/preferences'
import { ScrollArea } from '@/components/scroll-area'
import { FloatingHeader } from '@/components/floating-header'
import { PageTitle } from '@/components/page-title'
import { NotionContent } from '@/components/notion-content'
import { getChangelog, getPage, getPageSeo } from '@/lib/content'

export default async function About() {
  const page = await getPage('about')

  return (
    <ScrollArea className="flex flex-col" hasScrollTitle>
      <IdentityData path="/about" title="高信哲 · Xinzhe Gao" />
      <FloatingHeader backHref="/" scrollTitle={<Text id="about" />} />
      <div className="content-wrapper">
        <div className="content">
          <PageTitle title={<Text id="about" />} />
          <TranslationNotice missing={page?.translationMissing} />
          <div lang={page?.contentLocale}>
            <NotionContent content={introduction(page?.content)} />
          </div>
          <Suspense fallback={null}>
            <Updates />
          </Suspense>
        </div>
      </div>
    </ScrollArea>
  )
}

export async function generateMetadata() {
  const page = await getPageSeo('about')
  if (!page) return null
  return buildMetadata('/about', page.seo)
}

async function loadUpdates(after) {
  'use server'
  if (after && (typeof after !== 'string' || !/^log-\d+$/.test(after))) throw new Error('Invalid cursor')
  const { items, more } = await getChangelog(after)
  return {
    more,
    items: items.map(({ slug, title, date, contentLocale, content }) => ({
      slug, title, date, contentLocale, body: <NotionContent content={content} />
    }))
  }
}

async function Updates() {
  let initial
  try {
    initial = await loadUpdates(null)
  } catch {
    console.error('Could not load published changelog from Notion')
    return null
  }
  return initial.items.length ? <Changelog initial={initial} loadAction={loadUpdates} /> : null
}
