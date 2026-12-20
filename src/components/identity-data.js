import { draftMode } from 'next/headers'
import { absolute, person } from '@/lib/identity'
import { SITE } from '@/lib/site'
import { getLocale } from '@/lib/locale-server'

export async function IdentityData({ path, title, item, section }) {
  if ((await draftMode()).isEnabled) return null
  const locale = await getLocale()
  const url = absolute(path, locale)
  const home = absolute('/', locale)
  const author = person(locale)
  const graph = []
  if (path === '/') {
    graph.push({
      '@type': 'WebSite', '@id': SITE.url + '/#website', url: SITE.url + '/',
      name: '高信哲', alternateName: ['Xinzhe Gao', 'コウシンテツ', 'xinzhe.dev'],
      inLanguage: ['zh-CN', 'en', 'ja'], author, publisher: { '@id': author['@id'] }
    })
  } else {
    const crumbs = [[author.name, home]]
    if (section) crumbs.push([section.title, absolute(section.path, locale)])
    crumbs.push([title, url])
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map(([name, href], i) => ({ '@type': 'ListItem', position: i + 1, name, item: href }))
    })
    if (path === '/about') graph.push({ '@type': 'ProfilePage', url, inLanguage: locale, mainEntity: author })
    if (item) graph.push({
      '@id': url + '#content', mainEntityOfPage: url, ...item
    })
  }
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
}
