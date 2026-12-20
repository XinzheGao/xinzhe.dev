import { stableKey } from '@/lib/writing-routes.mjs'
import { TranslationNotice } from '@/components/preferences'
import { availableLocales } from '@/lib/translations/reader'
import { getLocale } from '@/lib/locale-server'
import { LocalizedDate } from '@/components/preferences'
import { metadata as buildMetadata, person, absolute } from '@/lib/identity'
import { IdentityData } from '@/components/identity-data'
import { translate } from '@/lib/i18n.mjs'
import { draftMode } from 'next/headers'
import { notFound } from 'next/navigation'

import { FloatingHeader } from '@/components/floating-header'
import { ScrollArea } from '@/components/scroll-area'
import { NotionContent } from '@/components/notion-content'
import { PageTitle } from '@/components/page-title'
import { WritingViews } from '@/components/writing-views'
import Link from '@/components/locale-link'
import { groupWriting, seriesSlug } from '@/lib/series.mjs'
import { getAllPosts, getPost } from '@/lib/content'

async function fetchData(slug) {
  const { isEnabled } = await draftMode()
  const data = await getPost(slug, isEnabled)
  if (!data) notFound()

  return {
    data
  }
}

export default async function WritingSlug({ params }) {
  const { slug } = await params
  const { data } = await fetchData(slug)

  const {
    title,
    date,
    seo: { description: seoDescription },
    content,
    sys: { firstPublishedAt, publishedAt: updatedAt }
  } = data

  const postDate = date || firstPublishedAt

  const datePublished = new Date(postDate).toISOString()
  const dateModified = new Date(updatedAt).toISOString()

  const locale = await getLocale()
  const key = seriesSlug(data.series)
  const folder = key && groupWriting(await getAllPosts(), locale).folders.get(key)
  const index = folder?.members.findIndex(item => item.slug === slug) ?? -1
  const previous = folder?.members[index - 1]
  const next = index >= 0 && folder.members[index + 1]
  const path = '/writing/' + slug
  const jsonLd = {
    '@type': 'BlogPosting',
    headline: title,
    description: seoDescription,
    datePublished,
    dateModified,
    author: person(locale),
    isPartOf: { '@id': absolute('/', 'zh-CN') + '#website' },
    ...(folder && { articleSection: folder.title }),
    url: absolute(path, locale),
    inLanguage: data.contentLocale || 'zh-CN'
  }

  return (
    <>
      <ScrollArea className="flex flex-col bg-white dark:bg-zinc-950">
        <FloatingHeader backHref={folder ? '/writing/' + key : '/writing'} backLabel={folder?.title} />
        <div className="content-wrapper">
          <article className="content" lang={data.contentLocale}>
            <PageTitle
              title={title}
              subtitle={
                <div className="flex flex-wrap items-center gap-3 text-sm text-gray-400 lg:text-base dark:text-zinc-400">
                  <time dateTime={postDate}>
                    <LocalizedDate date={postDate} />
                  </time>
                  <div className="lg:hidden">
                    <WritingViews slug={stableKey(slug)} />
                  </div>
                </div>
              }
              className="mb-6 flex flex-col gap-3"
            />
            <TranslationNotice missing={data?.translationMissing} />
            <NotionContent content={content} />
          </article>
          {(previous || next) && (
            <nav className="mt-8 flex justify-between gap-4 border-t pt-4 text-sm" aria-label={folder.title}>
              {previous && <Link rel="prev" className="hover:underline" href={'/writing/' + previous.slug}>← {previous.title}</Link>}
              {next && <Link rel="next" className="ml-auto text-right hover:underline" href={'/writing/' + next.slug}>{next.title} →</Link>}
            </nav>
          )}
        </div>
      </ScrollArea>
      {!data.translationMissing && (
        <IdentityData path={path} title={title} item={jsonLd}
          section={{ title: translate(locale, 'writing'), path: '/writing' }} />
      )}
    </>
  )
}

export async function generateMetadata({ params }) {
  const { slug } = await params
  const seoData = await getPost(slug, (await draftMode()).isEnabled)
  if (!seoData) return null

  const {
    date,
    seo: { title, description },
    sys: { firstPublishedAt, publishedAt: updatedAt }
  } = seoData

  const siteUrl = `/writing/${slug}`
  const postDate = date || firstPublishedAt
  const publishedTime = new Date(postDate).toISOString()
  const modifiedTime = new Date(updatedAt).toISOString()

  return buildMetadata(siteUrl, { title, pageTitle: seoData.title, description, translationMissing: seoData.translationMissing },
    availableLocales('posts', stableKey(slug)), {
      type: 'article', publishedTime, modifiedTime,
      authors: [absolute('/about', await getLocale())]
    })
}
