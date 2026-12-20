import { notFound } from 'next/navigation'
import { IdentityData } from '@/components/identity-data'
import { ScrollArea } from '@/components/scroll-area'
import { FloatingHeader } from '@/components/floating-header'
import { PageTitle } from '@/components/page-title'
import Link from '@/components/locale-link'
import { getLocale } from '@/lib/locale-server'
import { absolute, metadata, person, researchTitle } from '@/lib/identity'
import { getPapers } from '@/lib/research'
import { SITE } from '@/lib/site'

const headings = { 'zh-CN': '摘要', en: 'Abstract', ja: '概要' }

async function publication(params) {
  const [{ slug }, locale] = await Promise.all([params, getLocale()])
  const papers = await getPapers()
  const paper = papers.find(entry => entry.slug === slug)
  if (!paper) notFound()
  const abstractLocale = paper.abstract[locale] ? locale : Object.keys(paper.abstract).find(key => paper.abstract[key])
  return { paper, locale, path: '/research/' + slug, description: paper.abstract[abstractLocale], abstractLocale }
}

export async function generateMetadata({ params }) {
  const { paper, locale, path, description } = await publication(params)
  const base = await metadata(path, { title: paper.title, description }, undefined, { type: 'article' })
  return {
    ...base,
    title: { absolute: paper.title },
    authors: paper.authors.map(name => ({ name })),
    other: {
      ...(paper.doi && { citation_doi: paper.doi }),
      citation_title: paper.title,
      citation_author: paper.authors,
      citation_publication_date: paper.date,
      citation_conference_title: paper.conference,
      citation_language: paper.lang,
      citation_abstract_html_url: absolute(path, locale),
      ...(paper.pages && {
        citation_firstpage: String(paper.pages[0]),
        citation_lastpage: String(paper.pages[1])
      })
    }
  }
}

export default async function Publication({ params }) {
  const { paper, locale, path, description, abstractLocale } = await publication(params)
  const section = { title: researchTitle(locale), path: '/research' }
  const item = {
    '@type': 'ScholarlyArticle', headline: paper.title, inLanguage: paper.lang,
    url: absolute(path, locale), sameAs: paper.url, datePublished: paper.date.replace('/', '-'),
    ...(paper.doi && { identifier: { '@type': 'PropertyValue', propertyID: 'DOI', value: paper.doi } }),
    ...(paper.pages && { pageStart: paper.pages[0], pageEnd: paper.pages[1] }),
    ...(/\.pdf$/i.test(paper.url) && {
      encoding: { '@type': 'MediaObject', encodingFormat: 'application/pdf', contentUrl: paper.url }
    }),
    abstract: { '@value': description, '@language': abstractLocale },
    isPartOf: { '@type': 'CreativeWork', name: paper.conference },
    author: paper.authors.map(name => ['高 信哲', '高信哲', 'Xinzhe Gao', 'コウシンテツ'].includes(name)
      ? { ...person(locale), name } : { '@type': 'Person', name })
  }
  return (
    <ScrollArea className="flex flex-col" hasScrollTitle>
      <IdentityData path={path} title={paper.title} item={item} section={section} />
      <FloatingHeader backHref="/research" scrollTitle={paper.title} />
      <article className="content-wrapper">
        <div className="content">
          <p className="mb-3 text-sm text-gray-500 dark:text-zinc-400">
            {paper.venue}{paper.pages && ' · pp. ' + paper.pages.join('–')}
          </p>
          <PageTitle title={paper.title} lang={paper.lang} className="mb-3 text-balance" />
          <p lang={paper.lang}>{paper.authors.join(' · ')}</p>
          <h2 className="mt-8 mb-2">{headings[locale]}</h2>
          <p lang={abstractLocale} className="leading-relaxed">{description}</p>
          <div className="mt-6 flex flex-wrap gap-5">
            <a className="link" href={paper.url}>{paper.source}</a>
            <a className="link" href={SITE.scholar}>Google Scholar</a>
          </div>
          <p className="mt-10 border-t border-zinc-200 pt-5 dark:border-zinc-800">
            <Link href="/research">← {section.title}</Link>
          </p>
        </div>
      </article>
    </ScrollArea>
  )
}
