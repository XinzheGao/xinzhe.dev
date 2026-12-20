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
import { getProject, getProjectSeo } from '@/lib/content'

async function fetchData(slug) {
  const { isEnabled } = await draftMode()
  const data = await getProject(slug, isEnabled)
  if (!data) notFound()

  return {
    data
  }
}

export default async function ProjectSlug({ params }) {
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
  const path = '/projects/' + slug
  const jsonLd = {
    '@type': 'CreativeWork',
    headline: title,
    description: seoDescription,
    datePublished,
    dateModified,
    author: person(locale),
    url: absolute(path, locale),
    inLanguage: data.contentLocale || 'zh-CN'
  }

  return (
    <>
      <ScrollArea className="flex flex-col bg-white dark:bg-zinc-950">
        <FloatingHeader backHref="/projects" />
        <div className="content-wrapper">
          <article className="content" lang={data.contentLocale}>
            <PageTitle
              title={title}
              subtitle={
                <time dateTime={postDate} className="text-sm text-gray-400 lg:text-base dark:text-zinc-400">
                  <LocalizedDate date={postDate} />
                </time>
              }
              className="mb-6 flex flex-col gap-3"
            />
            <TranslationNotice missing={data?.translationMissing} />
            <NotionContent content={content} />
          </article>
        </div>
      </ScrollArea>
      {!data.translationMissing && (
        <IdentityData path={path} title={title} item={jsonLd}
          section={{ title: translate(locale, 'projects'), path: '/projects' }} />
      )}
    </>
  )
}

export async function generateMetadata({ params }) {
  const { slug } = await params
  const seoData = await getProjectSeo(slug)
  if (!seoData) return null

  const {
    date,
    seo: { title, description },
    sys: { firstPublishedAt, publishedAt: updatedAt }
  } = seoData

  const siteUrl = `/projects/${slug}`
  const postDate = date || firstPublishedAt
  const publishedTime = new Date(postDate).toISOString()
  const modifiedTime = new Date(updatedAt).toISOString()

  return buildMetadata(siteUrl, { title, pageTitle: seoData.title, description, translationMissing: seoData.translationMissing },
    availableLocales('projects', slug), {
      type: 'article', publishedTime, modifiedTime,
      authors: [absolute('/about', await getLocale())]
    })
}
