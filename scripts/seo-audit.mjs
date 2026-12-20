import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { appendFile } from 'node:fs/promises'
import { published, notion, update, select } from './seo-notion.mjs'
import registry from '../src/lib/writing-routes.json' with { type: 'json' }
import { stableKey, publicSlug } from '../src/lib/writing-routes.mjs'

const origin = 'https://xinzhe.dev'
const errors = new Map()
const times = []
const links = new Set()
const affected = new Set()
const fail = (path, reason) => {
  errors.set(path, [...(errors.get(path) ?? []), reason])
  const slug = path.match(/\/writing\/([^/?]+)/)?.[1]
  if (slug) affected.add(stableKey(slug))
}
const request = promisify(execFile)
async function read(path) {
  const url = new URL(path, origin)
  if (url.origin !== origin) throw Error('Off-site URL')
  for (let i = 0; i < 3; i++) {
    try {
      const { stdout, stderr } = await request('curl', [
        '--silent', '--compressed', '--max-time', '30', '--user-agent', 'XinzheSiteCheck/1.0',
        '--write-out', '%{stderr}%{http_code}\\n%{time_starttransfer}\\n%{redirect_url}', url.href
      ], { maxBuffer: 16 * 1024 * 1024 })
      const [code, seconds, location] = stderr.trim().split('\n')
      const status = Number(code)
      if (status === 429 || status >= 500) throw Error('Temporary failure')
      return { status, location, ms: Math.round(Number(seconds) * 1000), html: stdout }
    } catch {
      if (i === 2) return { status: 0, html: '' }
      await new Promise(resolve => setTimeout(resolve, 2500 * (i + 1)))
    }
  }
}

async function pool(values, job) {
  const queue = [...values]
  await Promise.all([0,1].map(async () => {
    while (queue.length) {
      const value = queue.shift()
      try { await job(value) } catch { fail(value, '解析失败') }
      await new Promise(resolve => setTimeout(resolve, 400))
    }
  }))
}
const xml = await read('/sitemap.xml')
const pages = new Map()
for (const [entry] of xml.html.matchAll(/<url>[\s\S]*?<\/url>/g)) {
  const url = new URL(entry.match(/<loc>([^<]+)/)[1])
  if (url.origin !== origin || pages.has(url.pathname)) fail(url.pathname, '站点地图域名或重复地址')
  const languages = [...entry.matchAll(/hreflang="([^"]+)"\s+href="([^"]+)"/gi)].map(m => m.slice(1))
  pages.set(url.pathname, languages)
}
if (xml.status !== 200 || !pages.has('/') || !pages.has('/writing')) throw Error('Sitemap HTTP ' + xml.status + ', bytes ' + xml.html.length + ', entries ' + pages.size)
const attr = (tag, name) => tag?.match(new RegExp('\\s' + name + '="([^"]*)"', 'i'))?.[1]
await pool(pages.keys(), async path => {
  const { status, html, ms } = await read(path)
  if (status !== 200) return fail(path, 'HTTP ' + status)
  times.push(ms)
  const tags = html.match(/<(?:meta|link)\s[^>]*>/gi) || []
  const meta = key => attr(tags.find(t => attr(t, 'name') === key), 'content')
  if (!/<title>[^<]+<\/title>/.test(html) || !meta('description')?.trim()) fail(path, '缺少标题或摘要')
  if (/noindex/i.test(meta('robots'))) fail(path, 'noindex')
  const canonical = attr(tags.find(t => attr(t, 'rel') === 'canonical'), 'href')
  if (!canonical || new URL(canonical).href !== origin + path) fail(path, 'canonical')
  const langs = pages.get(path)
  if (!langs.some(([lang]) => lang === 'x-default')) fail(path, '缺少默认语言')
  for (const [lang, href] of langs) {
    if (!tags.some(t => attr(t, 'hreflang') === lang && attr(t, 'href') && new URL(attr(t, 'href')).href === href)
        || !pages.get(new URL(href).pathname)?.some(([, back]) => back === origin + path)) fail(path, 'hreflang ' + lang)
  }
  const nodes = []
  for (const match of html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    const doc = JSON.parse(match[1])
    if (!doc['@context']) fail(path, '缺少 JSON-LD context')
    nodes.push(...(doc['@graph'] || [doc]))
  }
  if (/\/writing\/[^/]+$/.test(path) && !nodes.some(n => n['@type'] === 'BlogPosting' && n.author && n.headline)) fail(path, '文章结构化数据')
  if (/\/research\/[^/]+$/.test(path) && (!nodes.some(n => n['@type'] === 'ScholarlyArticle') ||
    !['citation_title','citation_author','citation_publication_date','citation_conference_title'].every(meta))) fail(path, '论文元数据')
  for (const [, href] of html.matchAll(/<a\s[^>]*?href="([^"]+)"/g)) {
    const url = new URL(href, origin + path)
    if (url.origin === origin && !pages.has(url.pathname) && !/^\/(?:api|_next|assets)\//.test(url.pathname)) links.add(url.pathname)
  }
})
let redirects = 0
const old = new Map()
for (const [key, entry] of Object.entries(registry)) {
  for (const prefix of ['', '/en', '/ja']) {
    for (const alias of [key, ...entry.history]) {
      old.set(prefix + '/writing/' + alias, prefix + '/writing/' + entry.slug)
    }
  }
}
await pool(old.keys(), async path => {
  const res = await read(path)
  if (res.status !== 308 || !res.location || new URL(res.location, origin).href !== origin + old.get(path)) fail(path, '旧址跳转异常')
  else redirects++
})
await pool([...links].filter(path => !old.has(path)), async path => {
  let current = path
  for (let i = 0; i < 5; i++) {
    const res = await read(current)
    if (res.status === 200) return
    if (res.status < 300 || res.status >= 400 || !res.location) break
    const next = new URL(res.location, origin + current)
    if (next.origin !== origin) return
    current = next.pathname
  }
  fail(path, '站内链接不可达')
})

const now = new Date().toISOString()
const checkOnly = process.argv.includes('--check-only')
const posts = checkOnly ? [] : await published()
for (const post of posts) {
  const slug = publicSlug(post.slug)
  if (!pages.has('/writing/' + slug)) fail('/writing/' + slug, '未列入站点地图')
  if (post.requested && post.requested !== slug) fail('/writing/' + slug, '地址待核对')
  const status = affected.has(post.slug) ? '异常' : !post.requested ? '警告' : '正常'
  // Daily timestamp writes invalidate the Notion body cache. Persist transitions only.
  if (post.status !== status) {
    try {
      await update(post.id, { 'SEO 检查': select(status), 'SEO 检查时间': { date: { start: now } } })
    } catch { fail('/writing/' + slug, '检查状态写入失败') }
  }
}
times.sort((a,b) => a-b)
const p = q => times[Math.floor(times.length * q)] ?? '—'
const summary = now.slice(0,16).replace('T',' ') + ' UTC · ' + pages.size + ' 个页面 · 旧址 ' + redirects + '/' + old.size +
  ' · 异常 ' + errors.size + ' · 响应头耗时 P50 / P95 ' + p(.5) + ' / ' + p(.95) + ' ms'
const details = [...errors].map(([path, issues]) => path + ' ' + issues.join('、'))
console.log(summary)
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, summary + '\n\n' + details.map(line => '    ' + line.replace(/[\r\n]/g,' ')).join('\n'))
const body = [summary, ...details.slice(0, 6)].join('\n').slice(0, 1800)
for (const line of details.slice(0,12)) console.log('Site check: ' + line.replace(/[\r\n]/g, ' '))
if (!checkOnly) await notion('blocks/43c2f6e1-253b-8138-8a8e-e3d2745d0d79/children', {
  children: [{ object: 'block', type: 'paragraph', paragraph: { rich_text: [
    { type: 'text', text: { content: body, link: { url: 'https://github.com/XinzheGao/xinzhe.dev/actions/runs/' + process.env.GITHUB_RUN_ID } } }
  ] } }]
}, 'PATCH')
if (errors.size) process.exitCode = 1
