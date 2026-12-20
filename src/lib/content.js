import { publicPost, stableKey } from './writing-routes.mjs'
import { articleDescription } from './seo.mjs'
import 'server-only'
import { localize } from './translations/reader'
import { getLocale } from './locale-server'
import { translate } from './i18n.mjs'
import { cache } from 'react'
import { draftMode } from 'next/headers'
import { unstable_cache } from 'next/cache'
import { createNotionClient } from './notion-client.mjs'
import { calculateReadingTime } from './reading-time.mjs'
import { NAVIGATION, getNavigationPage } from './navigation.mjs'
import { SITE } from '@/lib/site'

const client = createNotionClient({
  token: process.env.NOTION_API_TOKEN
})
const previewEnabled = async () => (await draftMode()).isEnabled
const readPosts = cache((preview, slug) => client.posts(preview, stableKey(slug)))
const readThoughts = cache((preview, slug) => client.thoughts(preview, slug))
const readProjects = cache((preview, slug) => client.projects(preview, slug))
const readPages = cache((preview, slug) => client.pages(preview, slug))
// Cache only source blocks. Publication checks happen before this read, translation afterwards.
// Bypass the per-fetch cache on misses so a new revision never inherits older child blocks.
const readBlocks = cache((id, revision, preview) => {
  const load = () => client.blocks(id, true)
  if (preview || !revision) return load()
  return unstable_cache(load, ['notion-blocks-v2', id, revision], {
    tags: ['notion-content'],
    revalidate: 1800
  })()
})

const readArticleContent = cache(async (id, revision, preview) => {
  const blocks = await readBlocks(id, revision, preview)
  return { content: { blocks }, readingTime: calculateReadingTime(blocks) }
})

// Share the cached home query with page/metadata reads, including draft preview rules.
export async function getSiteDescription(preview) {
  const locale = await getLocale()
  preview ??= await previewEnabled()
  const [home] = await readPages(preview, 'home')
  return (await localize(home, 'pages', { preview, locale }))?.defaultDescription || ''
}

export async function getAllPosts(preview, locale) {
  locale ??= preview === false ? 'zh-CN' : await getLocale()
  preview ??= await previewEnabled()
  const posts = await Promise.all((await readPosts(preview)).map((item) => localize(item, 'posts', { preview, locale })))
  return posts.map(publicPost)
}

export async function getAllPostsWithReadingTime(preview) {
  preview ??= await previewEnabled()
  const posts = await readPosts(preview)
  const result = []
  // Fill cold caches sequentially to avoid a burst of recursive Notion requests.
  for (const post of posts) {
    const { readingTime } = await readArticleContent(post.id, post.sys.publishedAt, preview)
    result.push({ ...(await localize(post, 'posts', { preview })), readingTime })
  }
  return result.map(publicPost)
}

// Social image generation only needs the localized title, without loading blocks.
export async function getWritingSeo(slug, preview) {
  preview ??= await previewEnabled()
  const [post] = await readPosts(preview, slug)
  return localize(post, 'posts', { preview })
}

export const getPost = cache(async (slug, preview) => {
  preview ??= await previewEnabled()
  const [post] = await readPosts(preview, slug)
  if (!post) return undefined
  const body = await readArticleContent(post.id, post.sys.publishedAt, preview)
  const data = await localize({ ...post, ...body }, 'posts', { preview })
  return { ...data, seo: { ...data.seo, description: articleDescription(data) } }
})

export async function getPage(slug, preview) {
  preview ??= await previewEnabled()
  if (!getNavigationPage(slug)) return undefined
  const [page] = await readPages(preview, slug)
  if (!page) return undefined
  const blocks = await readBlocks(page.id, page.sys.publishedAt, preview)
  return localize({ ...page, content: { blocks } }, 'pages', { preview })
}

export async function getPageSeo(slug, preview) {
  preview ??= await previewEnabled()
  const route = getNavigationPage(slug)
  const [page] = route ? await readPages(preview, slug) : []
  const description = page?.seo.description || (await getSiteDescription(preview))
  const localized = await localize(page, 'pages', { preview })
  const locale = await getLocale()
  return {
    ...localized,
    seo: {
      title:
        locale === 'zh-CN'
          ? page?.seo.title || route?.label || SITE.title
          : localized?.contentLocale === locale && localized?.seo?.title
            ? localized.seo.title
            : translate(locale, slug),
      description: localized?.seo.description || description
    }
  }
}

export async function getAllPageSlugs() {
  const pages = await readPages(false)
  return NAVIGATION.filter((page) => page.slug !== 'home' && page.slug !== 'research').map(
    (route) =>
      pages.find((page) => page.slug === route.slug) || {
        slug: route.slug,
        sys: {}
      }
  )
}

export async function getAllLogbook(preview) {
  preview ??= await previewEnabled()
  return Promise.all((await client.journey(preview)).map((entry) => localize(entry, 'journey', { preview })))
}

export async function getAllProjects(preview, locale) {
  locale ??= preview === false ? 'zh-CN' : await getLocale()
  preview ??= await previewEnabled()
  return Promise.all((await readProjects(preview)).map((item) => localize(item, 'projects', { preview, locale })))
}

export async function getProjectSeo(slug, preview) {
  preview ??= await previewEnabled()
  const [project] = await readProjects(preview, slug)
  return project
    ? localize(
        {
          ...project,
          seo: { ...project.seo, description: project.seo.description || (await getSiteDescription(preview)) }
        },
        'projects',
        { preview }
      )
    : undefined
}

export async function getProject(slug, preview) {
  preview ??= await previewEnabled()
  const project = await getProjectSeo(slug, preview)
  if (!project) return undefined
  const blocks = await readBlocks(project.id, project.sys.publishedAt, preview)
  return localize({ ...project, content: { blocks } }, 'projects', { preview })
}

export async function getAllThoughts(preview, locale) {
  locale ??= preview === false ? 'zh-CN' : await getLocale()
  preview ??= await previewEnabled()
  return Promise.all((await readThoughts(preview)).map((item) => localize(item, 'thoughts', { preview, locale })))
}

export async function getThoughtSeo(slug, preview) {
  preview ??= await previewEnabled()
  const [thought] = await readThoughts(preview, slug)
  return thought
    ? localize(
        {
          ...thought,
          seo: { ...thought.seo, description: thought.seo.description || (await getSiteDescription(preview)) }
        },
        'thoughts',
        { preview }
      )
    : undefined
}

export async function getThought(slug, preview) {
  preview ??= await previewEnabled()
  const thought = await getThoughtSeo(slug, preview)
  if (!thought) return undefined
  const blocks = await readBlocks(thought.id, thought.sys.publishedAt, preview)
  return localize({ ...thought, content: { blocks } }, 'thoughts', { preview })
}

export async function getAboutSections() {
  const preview = await previewEnabled()
  if (process.env.NOTION_ABOUT_DATA_SOURCE_ID) {
    try {
      const rows = await client.about(preview)
      const sections = []
      for (const row of rows) {
        const blocks = await readBlocks(row.id, row.sys.publishedAt, preview)
        sections.push(await localize({ ...row, content: { blocks } }, 'about', { preview }))
      }
      // An empty result means both sections are unpublished. Never revive them on that path.
      return sections
    } catch {
      console.error('About source unavailable; using the published navigation page')
    }
  }
  const legacy = await getPage('about', preview)
  return legacy ? [legacy] : []
}

export async function getChangelog(after) {
  if (!process.env.NOTION_CHANGELOG_DATA_SOURCE_ID) return { items: [], more: false }
  const preview = await previewEnabled()
  const rows = await client.changelog(preview)
  const start = after ? rows.findIndex(row => row.slug === after) + 1 : 0
  const items = []
  for (const row of rows.slice(start, start + 5)) {
    const blocks = await readBlocks(row.id, row.sys.publishedAt, preview)
    items.push(await localize({ ...row, content: { blocks } }, 'changelog', { preview }))
  }
  return { items, more: start + 5 < rows.length }
}
