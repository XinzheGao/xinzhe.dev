import { Suspense } from 'react'
import { Changelog } from './changelog'
import { metadata as buildMetadata, introduction } from '@/lib/identity'
import { IdentityData } from '@/components/identity-data'
import { SITE } from '@/lib/site'
import { Link } from '@/components/link'
import { TranslationNotice, Text } from '@/components/preferences'
import { ScrollArea } from '@/components/scroll-area'
import { FloatingHeader } from '@/components/floating-header'
import { PageTitle } from '@/components/page-title'
import { NotionContent } from '@/components/notion-content'
import { getChangelog, getAboutSections, getPageSeo } from '@/lib/content'

// Notion stores absolute URLs. Route our own article links through the locale-aware Link.
function sectionBody(content) {
  return { blocks: content.blocks.map(block => {
    const value = block[block.type]
    if (!value?.rich_text) return block
    const rich_text = value.rich_text.map(item => {
      const url = item.href || item.text?.link?.url
      return url?.startsWith('https://xinzhe.dev/writing/')
        ? { ...item, href: url.slice('https://xinzhe.dev'.length) }
        : item
    })
    return { ...block, [block.type]: { ...value, rich_text } }
  }) }
}

export default async function About() {
  const sections = await getAboutSections()

  return (
    <ScrollArea className="flex flex-col" hasScrollTitle>
      <IdentityData path="/about" title="高信哲 · Xinzhe Gao" />
      <FloatingHeader backHref="/" scrollTitle={<Text id="about" />} />
      <div className="content-wrapper">
        <div className="content">
          <PageTitle title={<Text id="about" />} />
          <TranslationNotice missing={sections.some(section => section.translationMissing)} />
          {sections.map(({ slug, title, contentLocale, content }) => {
            if (slug === 'about') return (
              <div key={slug} lang={contentLocale}><NotionContent content={introduction(content)} /></div>
            )
            const anchor = 'about-' + slug
            return (
              <section key={slug} lang={contentLocale} aria-labelledby={anchor}>
                <h2 id={anchor} className="mb-2 mt-6 scroll-mt-20"><a href={'#' + anchor}>{title}</a></h2>
                <div className="[&_th]:border-0 [&_td]:border-0 [&_th]:pl-0 [&_td]:pr-0 [&_th]:w-1/3 [&_th]:font-normal [&_th]:text-gray-500 dark:[&_th]:text-zinc-400 [&_td]:break-words [&_table]:table-fixed">
                  <NotionContent content={sectionBody(content)} />
                </div>
                {slug === 'me' && (
                  <p className="mb-6 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                    <Link href={SITE.github}>GitHub</Link>
                    <Link href={SITE.scholar}>Google Scholar</Link>
                    <Link href="/contact"><Text id="contactMe" /> →</Link>
                  </p>
                )}
              </section>
            )
          })}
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
