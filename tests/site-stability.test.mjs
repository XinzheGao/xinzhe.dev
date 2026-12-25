import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createAdminBackend } from '../src/lib/translation-admin/backend.mjs'
import { createNotionClient } from '../src/lib/notion-client.mjs'
import { withRetry } from '../src/lib/retry.mjs'
import { seriesTitle } from '../src/lib/series.mjs'
import { suggestAddress } from '../src/lib/writing-routes.mjs'
import { localizationIssues } from '../scripts/seo-locales.mjs'
import { hash, sourceHash } from '../src/lib/translations/core.mjs'
import { completeReviewed } from '../src/lib/translations/reviewed.mjs'

test('disabled remote workflow overrides stale settings and blocks all dispatch and enable requests', async () => {
  const sha = 'c'.repeat(40)
  const writes = []
  const encoded = item => Response.json({ sha, encoding: 'base64', content: Buffer.from(JSON.stringify(item)).toString('base64') })
  const backend = createAdminBackend({
    env: { TRANSLATION_ADMIN_BACKEND: 'github', TRANSLATION_GITHUB_TOKEN: 'mock',
      TRANSLATION_GITHUB_REPOSITORY: 'owner/repo', TRANSLATION_GITHUB_BRANCH: 'main' },
    fetcher: async (url, init) => {
      if (init.method) writes.push(url)
      if (url.includes('/runs?')) return Response.json({ workflow_runs: [] })
      if (url.includes('/artifacts?')) return Response.json({ artifacts: [] })
      if (url.endsWith('/translations.yml')) return Response.json({ state: 'disabled_manually' })
      if (url.includes('/automation.json')) return encoded({ enabled: true, frequency: 'daily' })
      if (url.includes('/jobs.json')) return encoded({})
      if (url.includes('/catalog.json')) return Response.json({ sha, encoding: 'none', content: '' })
      if (url.endsWith('/git/blobs/' + sha)) return encoded({ documents: { large: 'x'.repeat(1200000) } })
      throw Error('unexpected request')
    }
  })
  const state = await backend.state()
  assert.equal(state.catalog.documents.large.length, 1200000)
  assert.equal(state.worker.online, false)
  assert.equal(state.automation.enabled, false)
  await assert.rejects(backend.enqueue({ slug: 'post-1', locale: 'en' }), /停用/)
  await assert.rejects(backend.checkAll(), /停用/)
  await assert.rejects(backend.saveAutomation({ enabled: true, frequency: 'weekly' }), /停用/)
  assert.deepEqual(writes, [])
})

test('Notion retries a closed socket and a temporary HTTP error with fresh timeout signals', async () => {
  const waits = [], signals = new Set()
  const client = createNotionClient({
    token: 'mock', sources: { posts: 'articles' }, pause: async ms => waits.push(ms),
    fetcher: async (_, init) => {
      signals.add(init.signal)
      if (signals.size === 1) throw new TypeError('fetch failed')
      if (signals.size === 2) return new Response('', { status: 502 })
      return Response.json({ results: [], has_more: false })
    }
  })
  assert.deepEqual(await client.posts(), [])
  assert.equal(signals.size, 3)
  assert.deepEqual(waits, [300, 600])
})

test('transient retries stop at budget and never shorten an excessive Retry-After', async () => {
  let calls = 0
  const pause = async () => {}
  await assert.rejects(withRetry(async () => { calls++; throw new DOMException('Timeout','TimeoutError') }, { pause }))
  assert.equal(calls, 3)
  await assert.rejects(withRetry(async () => {
    calls++
    return new Response('', { status: 429, headers: { 'retry-after': '300' } })
  }, { pause }), /429/)
  assert.equal(calls, 4)
})

test('new routes use an existing translation or stable local terms and never collide', () => {
  const post = { slug: 'post-44', title: '读书笔记' }
  assert.equal(suggestAddress(post, undefined, {}), 'article-44')
  const english = 'A Guide to Docker'
  assert.equal(suggestAddress(post, english, {}), 'guide-docker')
  assert.equal(suggestAddress(post, english, { 'post-1': { slug: 'guide-docker', history: [] } }), 'guide-docker-44')
  assert.equal(suggestAddress({ ...post, title: '用 Python 读 CSV' }, null, {}), 'python-csv')
})

test('missing locales and Chinese collection metadata are reported even for HTTP 200', () => {
  const id = '2eafe8d3-2b7b-415f-9780-6fe1be0877dc'
  const path = '/writing/series/' + id
  const original = { title: '大语言模型与游戏 NPC 研究' }
  const labels = new Map([[path, original], ['/en' + path, original], ['/writing/a', {}]])
  assert.equal(localizationIssues(labels, labels).length, 3)
  const en = seriesTitle({ id, name: 'renamed' }, 'en')
  assert.equal(en, 'LLMs and Game NPC Research')
  assert.equal(seriesTitle({ id: 'b3cac551-f4bc-4c52-a185-d4057c36c7fd' }, 'ja'), 'Docker 学習ノート')
  labels.set('/en' + path, { title: en, description: en })
  labels.set('/en/writing/a', { title: 'Title' })
  labels.set('/ja/writing/a', { title: '日本語' })
  assert.deepEqual(localizationIssues(labels, labels), [])
})

test('reviewed text is merged only into the source revision it was prepared for', () => {
  const rich = (content, code = false) => ({ type: 'text', text: { content }, annotations: { code } })
  const document = { title: '标题', content: { blocks: [{ id: 'a', type: 'paragraph',
    paragraph: { rich_text: [rich('运行'), rich('node',true), rich('。')] } }] } }
  const revision = sourceHash(document)
  const old = { texts: ['Title'], hash: hash(['policy',['标题'],[['title']]]), locked: true }
  const record = { segments: { title: old } }
  const patch = { sourceHash: revision, segments: { 'block:a': { sourceDigest: hash(['运行','。']), texts: ['Run ','.'] } } }
  const options = { document, record, patch, policy: 'policy', job: { state: 'failed', sourceHash: revision }, now: 'now' }
  const result = completeReviewed(options)
  assert.equal(result.segments.title, old)
  assert.ok(result.segments['block:a'].locked)
  assert.deepEqual(result.published.document.content.blocks[0].paragraph.rich_text.map(r => r.text.content), ['Run ','node','.'])
  assert.throws(() => completeReviewed({ ...options, record: result }))
  assert.throws(() => completeReviewed({ ...options, document: { ...document, title: '改' } }))
  assert.throws(() => completeReviewed({ ...options, patch: { ...patch, segments: {} } }))
  assert.equal(record.published, undefined)
})

test('automated address sync has no model credentials and publication uses Git alone', async () => {
  const files = await Promise.all(['.github/workflows/translations.yml', '.github/workflows/writing-routes.yml',
    '.github/workflows/reviewed.yml','src/lib/translation-admin/backend.mjs','scripts/sync-writing-routes.mjs']
    .map(path => readFile(path, 'utf8')))
  assert.doesNotMatch(files.join('\n'), /VERCEL_DEPLOY_HOOK/)
  assert.doesNotMatch(files[0], /sync-writing-routes/)
  assert.doesNotMatch(files.slice(1).join('\n'), /TRANSLATION_API_KEY|chat\/completions/)
  assert.doesNotMatch(files[2], /^  (?:schedule|push|repository_dispatch):/m)
})
