import { Suspense } from 'react'
import { Changelog } from './changelog'
import { metadata as buildMetadata, introduction } from '@/lib/identity'
import { IdentityData } from '@/components/identity-data'
import Link from '@/components/locale-link'
import styles from './about.module.css'
import { TranslationNotice, Text } from '@/components/preferences'
import { ScrollArea } from '@/components/scroll-area'
import { FloatingHeader } from '@/components/floating-header'
import { NotionContent } from '@/components/notion-content'
import { getChangelog, getAboutSections, getPageSeo } from '@/lib/content'

// Notion auto-links the bare domain. Older translations may still contain vendor links.
function sectionBody(content) {
  const plain = item => ({
    ...item, href: null, ...(item.text && { text: { ...item.text, link: null } })
  })
  const blocks = content.blocks.map(block => {
    const value = block[block.type]
    if (block.type === 'table') {
      return {
        ...block,
        children: (block.children || []).map(row => ({
          ...row,
          table_row: { ...row.table_row, cells: row.table_row.cells.map(cell => cell.map(plain)) }
        }))
      }
    }
    if (!value?.rich_text) return block
    const rich_text = value.rich_text.map(item => {
      const url = item.href || item.text?.link?.url
      if (/^https?:\/\/(www\.)?xinzhe\.dev\/?$/i.test(url)) return plain(item)
      return url?.startsWith('https://xinzhe.dev/writing/')
        ? { ...item, href: url.slice('https://xinzhe.dev'.length) }
        : item
    })
    if (block.type === 'heading_3') return { ...block, type: 'heading_2', heading_2: { ...value, rich_text } }
    return { ...block, [block.type]: { ...value, rich_text } }
  })
  return { blocks }
}

export default async function About() {
  const sections = await getAboutSections()

  return (
    <ScrollArea className="flex flex-col" hasScrollTitle>
      <IdentityData path="/about" title="高信哲 · Xinzhe Gao" />
      <FloatingHeader backHref="/" />
      <div className="content-wrapper">
        <div className={`content ${styles.about}`}>
          <TranslationNotice missing={sections.some(section => section.translationMissing)} />
          {sections.map(({ slug, title, contentLocale, content }) => {
            if (slug === 'about') return (
              <div key={slug} lang={contentLocale}><NotionContent content={introduction(content)} /></div>
            )
            const anchor = 'about-' + slug
            return (
              <section className={styles.module} key={slug} lang={contentLocale} aria-labelledby={anchor}>
                <h1 id={anchor} className="mb-4 scroll-mt-20">{title}</h1>
                <div className={styles.body}>
                  <NotionContent content={sectionBody(content)} linkHeadings={false} />
                </div>
                {slug === 'me' && (
                  <Link href="/contact" className={styles.contact}><Text id="contactMe" /></Link>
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
