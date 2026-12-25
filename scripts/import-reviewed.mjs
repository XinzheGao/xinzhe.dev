import { createTranslationSourceClient } from '../src/lib/translations/source-client.mjs'
import { readJSON, writeJSON, withStoreLock } from '../src/lib/translations/store.mjs'
import { completeReviewed } from '../src/lib/translations/reviewed.mjs'
import { policyHash } from '../src/lib/translations/core.mjs'

const root = 'translations'
const client = createTranslationSourceClient()
if (!process.env.NOTION_API_TOKEN || !process.env.TRANSLATION_MODEL) throw Error('Missing read configuration')
const version = (process.env.TRANSLATION_BASE_URL || 'https://api.deepseek.com') + '/' + process.env.TRANSLATION_MODEL
await withStoreLock(root, async () => {
  const catalog = await readJSON(root + '/catalog.json')
  const jobs = await readJSON(root + '/jobs.json')
  const reviewed = await readJSON(root + '/reviewed.json')
  const glossary = await readJSON(root + '/glossary.json')
  const originals = new Map()
  const now = new Date().toISOString()
  for (const [key, patch] of Object.entries(reviewed)) {
    if (!/^posts:post-\d+:(en|ja)$/.test(key)) throw Error('Unexpected review key')
    const [, slug, locale] = key.split(':')
    const locales = catalog.documents['posts:' + slug]
    const job = jobs[key]
    if (locales?.[locale]?.published && job?.state === 'succeeded') continue
    if (!originals.has(slug)) {
      const [post] = await client.posts(false, slug)
      if (!post) throw Error('Post no longer public: ' + slug)
      originals.set(slug, { ...post, content: { blocks: await client.blocks(post.id, true) } })
    }
    const policy = policyHash(locale, glossary[locale] || {}, version)
    locales[locale] = completeReviewed({
      document: originals.get(slug), record: locales[locale], job, patch, now, policy
    })
    jobs[key] = { ...job, state: 'succeeded', error: null, retryBlocked: false, finishedAt: now, policy }
    console.log(key + ' validated')
  }
  for (const [slug, original] of originals) {
    const [latest] = await client.posts(false, slug)
    if (!latest || latest.id !== original.id || latest.sys.publishedAt !== original.sys.publishedAt)
      throw Error('Publication changed: ' + slug)
  }
  if (process.argv.includes('--apply') && originals.size) {
    await writeJSON(root + '/catalog.json', catalog)
    await writeJSON(root + '/jobs.json', jobs)
  }
})
