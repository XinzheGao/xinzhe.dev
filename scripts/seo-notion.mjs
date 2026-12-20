import { mapPost, plainText } from '../src/lib/notion-client.mjs'

const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
export async function notion(path, body, method = 'POST') {
  const token = process.env.NOTION_API_TOKEN
  if (!token) throw Error('Missing Notion credentials')
  for (let attempt = 0; attempt < 3; attempt++) {
    await pause(380)
    const response = await fetch('https://api.notion.com/v1/' + path, {
      method, headers: { Authorization: 'Bearer ' + token, 'Notion-Version': '2025-09-03', 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(20000)
    })
    if (response.ok) return response.json()
    if (response.status !== 429) throw Error('Notion HTTP ' + response.status)
    await pause(1000 * (Number(response.headers.get('retry-after')) || 2))
  }
  throw Error('Notion rate limit')
}
export const rich = content => ({ rich_text: content ? [{ type: 'text', text: { content } }] : [] })
export const select = name => ({ select: { name } })
export const update = (id, properties) => notion('pages/' + id, { properties }, 'PATCH')
export async function published() {
  const posts = []
  let cursor
  do {
    const data = await notion('data_sources/' + process.env.NOTION_POSTS_DATA_SOURCE_ID + '/query', {
      start_cursor: cursor, filter: { property: '状态', status: { equals: '已发布' } }
    })
    for (const page of data.results) {
      const post = mapPost(page)
      if (!post) continue
      const p = page.properties
      posts.push({ ...post, requested: plainText(p.Slug.rich_text).trim(),
        history: plainText(p['历史 Slug'].rich_text), method: p['Slug 生成方式'].select?.name,
        status: p['SEO 检查'].select?.name, edited: page.last_edited_time })
    }
    cursor = data.next_cursor
  } while (cursor)
  return posts
}
