import { stableKey } from '@/lib/writing-routes.mjs'
import { groupWriting } from '@/lib/series.mjs'
import { getPapers } from '@/lib/research'
import { languageAlternates, localePath } from '@/lib/locale-routing.mjs'
import { availableLocales } from '@/lib/translations/reader'
import { SITE } from '@/lib/site'
import { getAllPosts, getAllPageSlugs, getAllProjects, getAllThoughts } from '@/lib/content'
import { getSortedPosts } from '@/lib/utils'

export const revalidate = 3600

export default async function sitemap() {
  const [allPosts, allPages, allProjects, allThoughts, papers] = await Promise.all([
    getAllPosts(false),
    getAllPageSlugs(),
    getAllProjects(false),
    getAllThoughts(false),
    getPapers()
  ])

  const sortedWritings = getSortedPosts(allPosts)
  const writings = sortedWritings.map((post) => {
    return {
      url: `${SITE.url}/writing/${post.slug}`,
      lastModified: post.sys.publishedAt,
      changeFrequency: 'yearly',
      priority: 0.5
    }
  })

  const pages = allPages.map((page) => {
    let changeFrequency = 'yearly'
    if (['writing', 'projects', 'thoughts', 'journey'].includes(page.slug)) changeFrequency = 'monthly'

    const lastModified = page.sys.publishedAt
    let priority = 0.5
    if (['writing', 'projects', 'thoughts', 'journey'].includes(page.slug)) priority = 0.8

    return {
      url: `${SITE.url}/${page.slug}`,
      lastModified,
      changeFrequency,
      priority
    }
  })

  const entries = [
    {
      url: SITE.url,
      changeFrequency: 'weekly',
      priority: 1
    },
    {
      url: SITE.url + '/research',
      changeFrequency: 'yearly',
      priority: 0.8
    },
    ...papers.map(({ slug }) => ({
      url: SITE.url + '/research/' + slug,
      changeFrequency: 'yearly',
      priority: 0.7
    })),
    { url: SITE.url + '/contact' },
    ...Array.from(groupWriting(sortedWritings, 'zh-CN').folders.keys(), slug => ({
      url: SITE.url + '/writing/' + slug
    })),
    ...pages,
    ...writings,
    ...allProjects.map((project) => ({
      url: `${SITE.url}/projects/${project.slug}`,
      lastModified: project.sys.publishedAt,
      changeFrequency: 'yearly',
      priority: 0.5
    })),
    ...allThoughts.map((thought) => ({
      url: `${SITE.url}/thoughts/${thought.slug}`,
      lastModified: thought.sys.publishedAt,
      changeFrequency: 'yearly',
      priority: 0.5
    }))
  ]
  return entries.flatMap((entry) => {
    const path = entry.url.slice(SITE.url.length) || '/'
    const match = path.match(/^\/(writing|projects|thoughts)\/([^/]+)$/)
    const locales = match
      ? availableLocales(match[1] === 'writing' ? 'posts' : match[1], match[1] === 'writing' ? stableKey(match[2]) : match[2])
      : ['zh-CN', 'en', 'ja']
    const languages = Object.fromEntries(
      Object.entries(languageAlternates(path, 'zh-CN', locales).languages).map(([locale, href]) => [
        locale,
        `${SITE.url}${href}`
      ])
    )
    return locales.map((locale) => ({
      ...entry,
      url: `${SITE.url}${localePath(path, locale)}`,
      alternates: { languages }
    }))
  })
}
