import { readFile, writeFile } from 'node:fs/promises'
import { assignAddress, routeIndex, suggestAddress } from '../src/lib/writing-routes.mjs'
import { published, notion } from './seo-notion.mjs'

const path = 'src/lib/writing-routes.json'
const routes = JSON.parse(await readFile(path, 'utf8'))
// Prefer the editor's slug. When none is specified, derive one from an
// existing English title or the ASCII terms of the original. Never call an LLM.
const { documents } = JSON.parse(await readFile('translations/catalog.json', 'utf8'))
function generate(post) {
  const english = documents['posts:' + post.slug]?.en?.published?.document?.title
  return suggestAddress(post, english, routes)
}

const posts = await published()
// Reserve manual requests first. Only published content enters the public registry.
for (const post of posts.sort((a,b) => Number(!!b.requested) - Number(!!a.requested))) {
  const key = post.slug
  if (!/^post-\d+$/.test(key)) throw Error('Unexpected Notion formula')
  const old = routes[key]
  const slug = post.requested || old?.slug || generate(post)
  if (old && old.slug === slug) continue
  const current = await notion('pages/' + post.id, undefined, 'GET')
  if (current.last_edited_time !== post.edited || !mapStillPublished(current)) continue
  if (!slug) {
    console.warn(key + ': no suitable address, retaining stable URL')
    continue
  }
  const next = structuredClone(routes)
  try { assignAddress(next, key, slug) } catch {
    console.warn(key + ': invalid or reserved slug; address unchanged')
    continue
  }
  // Never write back to Notion.
  routes[key] = { ...next[key], method: post.requested ? '手动指定' : '自动生成' }
}
function mapStillPublished(page) {
  return !page.archived && !page.in_trash && page.properties['状态'].status?.name === '已发布'
}
routeIndex(routes)
await writeFile(path, JSON.stringify(routes, null, 2) + '\n')
