import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ENGINE_VERSION, hash, policyHash, segmentsOf, sourceHash, translateDocument, validateTexts } from '../src/lib/translations/core.mjs'
import { createTranslator } from '../src/lib/translations/provider.mjs'
import { translateKind } from '../src/lib/translations/runner.mjs'
import { readJSON, writeJSON } from '../src/lib/translations/store.mjs'

const rich = (content, code = false) => ({
  type: 'text', text: { content }, plain_text: content, annotations: { code }
})
const code = content => rich(content, true)
const block = (id, ...rich_text) => ({ id, type: 'paragraph', paragraph: { rich_text } })
const response = translations => Response.json({
  choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ translations }) } }]
})
const requests = (handler, calls = []) => createTranslator({
  apiKey: 'offline-test', model: 'mock', pause: async () => {},
  fetcher: async (_, options) => {
    const prompt = JSON.parse(options.body)
    const request = JSON.parse(prompt.messages[1].content)
    calls.push(request)
    return handler(request, calls.length)
  }
})
const translated = slots => Object.fromEntries(slots.map(({ id }) => [id, `translated-${id}`]))

// Representative actual Notion fragments at the first missing checkpoints.
// Keep realistic interleaved code and punctuation, not entire private source documents.
const cases = [
  ['post-34', ['en'], block('34', rich('链接已经从 '), code('/v1'), rich(' 变成了 '), code('/v2'), rich('。最后一次更有意思。'))],
  ['post-33', ['en'], block('33', rich('避免 '), code('post-10'), rich(' 排在 '), code('post-2'), rich(' 前面。'))],
  ['post-29', ['en'], block('29', rich('末尾的 '), code('ro'), rich(' 表示容器只能读。'))],
  ['post-31', ['en', 'ja'], block('31', code('web'), rich(' 提供页面，'), code('reader'), rich(' 负责读取一次。Compose 创建的默认网络允许用服务名解析地址，所以客户端写的是 '), code('web'), rich('。'))],
  ['post-43-ja', ['ja'], block('43-ja', code('src/lib/notion-client.mjs'), rich(' 的 '), code('query()'), rich(' 在请求中加入状态条件，返回后再由 '), code('visiblePage()'), rich(' 检查记录是否有效。文章还有一层校验，下面摘自 '), code('mapPost()'), rich('。'))],
  ['post-43-en', ['en'], block('43-en', rich('下面给出对应断言，'), code('post'), rich(' 代表标题、链接名均有效且已发布的记录，日期字段为 '), code('2026-12-20'), rich('。'))]
]

for (const [name, locales, paragraph] of cases) {
  for (const locale of locales) {
    test(`${name} ${locale}: merged response recovers without moving code or dropping slots`, async () => {
      const document = { content: { blocks: [paragraph] } }
      const [definition] = segmentsOf(document)
      const calls = []
      const translate = requests(({ slots }) => response(slots.length > 1
        ? ['merged response'] : translated(slots)), calls)
      const result = await translateDocument({ document, locale, translate })
      const entry = result.segments[definition.key]
      assert.equal(entry.texts.length, definition.texts.length)
      const newSlots = result.published.document.content.blocks[0].paragraph.rich_text
      paragraph.paragraph.rich_text.forEach((old, i) => {
        if (old.annotations.code) assert.deepEqual(newSlots[i], old)
      })
      assert.ok(calls.every(({ slots }) => slots.every(({ text }) => text !== '。')))
      assert.ok(calls.length <= 12)
      const literal = definition.texts.indexOf('。')
      if (literal >= 0) assert.equal(entry.texts[literal], locale === 'en' ? '.' : '。')
      assert.equal(entry.hash, hash([policyHash(locale, {}, ''), definition.texts, definition.paths]))
    })
  }
}

test('indexed response salvages correct slots and retries only missing/empty or changed protected slots', async () => {
  const calls = []
  const translate = requests(({ slots }, n) => response(n === 1
    ? { 0: 'correct first', 1: '', 3: '[bad](https://evil.test)' }
    : Object.fromEntries(slots.map(({ id }) => [id, id === 3 ? '[good](https://example.com)' : 'repaired']))), calls)
  assert.deepEqual(await translate(['第一项', '第二项', '。', '[原文](https://example.com)'], { locale: 'en' }),
    ['correct first', 'repaired', '.', '[good](https://example.com)'])
  assert.deepEqual(calls.map(({ slots }) => slots.map(({ id }) => id)), [[0, 1, 3], [1, 3]])
})

test('punctuation only costs no API calls; exact ordered legacy output remains accepted', async () => {
  const calls = []
  const translate = requests(({ slots }) => response(slots.map(({ id }) => `text-${id}`)), calls)
  assert.deepEqual(await translate(['，', '。', '！'], { locale: 'en' }), [',', '.', '!'])
  assert.equal(calls.length, 0)
  assert.deepEqual(await translate(['第一', '第二'], { locale: 'en' }), ['text-0', 'text-1'])
  assert.equal(calls.length, 1)
  assert.throws(() => validateTexts(new Array(1), ['第一']), /Invalid translation shape/)
  assert.throws(() => validateTexts([' '], ['第一']), /Invalid translation shape/)
})

test('unknown IDs, invalid JSON and changed code never silently pass; requests have a hard budget', async () => {
  const calls = []
  const translate = requests(() => response({ 999: 'invented' }), calls)
  await assert.rejects(translate(['内容'], { locale: 'en' }), /Invalid translation shape/)
  assert.equal(calls.length, 2)
  const invalid = requests(() => Response.json({
    choices: [{ finish_reason: 'stop', message: { content: 'not-json: private' } }]
  }))
  await assert.rejects(invalid(['内容'], { locale: 'en' }), /^Error: Translation response was not valid JSON$/)
  await assert.rejects(requests(() => response(['changed']))(['保留 `code`'], { locale: 'en' }), /protected code/)
  const budget = []
  const alwaysMerged = requests(({ slots }) => response(slots.length === 1 ? ['valid'] : ['merged']), budget)
  await assert.rejects(alwaysMerged(Array.from({ length: 20 }, (_, i) => `段落${i}`), { locale: 'en' }), /budget exhausted/)
  assert.equal(budget.length, 12)
})

test('429 / 5xx are retried only three times; nonretryable HTTP stops immediately', async () => {
  const transient = []
  await assert.rejects(requests(() => new Response('private', { status: 503 }), transient)(['原文'], { locale: 'en' }), /HTTP 503/)
  assert.equal(transient.length, 3)
  const permanent = []
  await assert.rejects(requests(() => new Response('private', { status: 403 }), permanent)(['原文'], { locale: 'ja' }), /HTTP 403/)
  assert.equal(permanent.length, 1)
})

const makeSource = () => ({
  id: 'page-id', slug: 'sample', title: '标题', sys: { publishedAt: 'rev-1' },
  content: { blocks: [block('a', rich('原文 A')), block('b', rich('原文 B'))] }
})
const mockClient = source => ({
  posts: async () => [{ ...source, content: undefined }],
  blocks: async () => structuredClone(source.content.blocks)
})
const providerVersion = () => `${process.env.TRANSLATION_BASE_URL || 'https://api.deepseek.com'}/${process.env.TRANSLATION_MODEL}`
const fake = async (texts, { locale }) => texts.map(text => `${locale}:${text}`)

test('legacy failed jobs pause on all scans; targeted retry resumes missing slots and preserves other locale', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'translate-recovery-'))
  try {
    const source = makeSource()
    const ja = await translateDocument({ document: source, locale: 'ja', translate: fake, providerVersion: providerVersion() })
    const en = await translateDocument({ document: source, locale: 'en', translate: fake, providerVersion: providerVersion() })
    const partial = { segments: { title: en.segments.title, 'block:a': en.segments['block:a'] } }
    await writeJSON(join(directory, 'catalog.json'), { version: 1, documents: { 'posts:sample': { en: partial, ja } } })
    await writeJSON(join(directory, 'jobs.json'), {
      'posts:sample:en': { state: 'failed', attempts: 4, sourceHash: sourceHash(source), error: 'Invalid translation shape or empty text' }
    })
    const paths = ['catalog.json', 'jobs.json']
    const before = await Promise.all(paths.map(file => readFile(join(directory, file), 'utf8')))
    const keys = []
    const run = values => translateKind({ directory, client: mockClient(source), values: { kind: 'posts', ...values },
      translatorFactory: () => async (texts, options) => { keys.push(options.key); return fake(texts, options) } })
    assert.equal(await run({ all: true }), false)
    assert.equal(await run({ slug: 'sample' }), false)
    assert.deepEqual(keys, [])
    assert.deepEqual(await Promise.all(paths.map(file => readFile(join(directory, file), 'utf8'))), before)
    assert.equal(await run({ slug: 'sample', locale: 'en' }), true)
    assert.deepEqual(keys, ['block:b'])
    const catalog = await readJSON(join(directory, 'catalog.json'))
    assert.deepEqual(catalog.documents['posts:sample'].ja, ja)
    assert.deepEqual(catalog.documents['posts:sample'].en.segments['block:a'], partial.segments['block:a'])
    assert.equal(ENGINE_VERSION, 1)
    keys.length = 0
    assert.equal(await run({ all: true }), true)
    assert.deepEqual(keys, [])
  } finally { await rm(directory, { recursive: true, force: true }) }
})

test('failed validation keeps old published snapshot and checkpoint, records diagnostic block, and pauses unchanged revision', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'translate-recovery-'))
  try {
    const source = makeSource()
    const initial = await translateDocument({ document: source, locale: 'en', translate: fake, providerVersion: providerVersion() })
    await writeJSON(join(directory, 'catalog.json'), { version: 1, documents: { 'posts:sample': { en: initial } } })
    source.title = '新标题'
    source.content.blocks[1] = block('b', rich('新正文'))
    let calls = 0
    let failing = true
    const run = () => translateKind({ directory, client: mockClient(source), values: { kind: 'posts', all: true, locale: 'en' },
      translatorFactory: () => async (texts, options) => {
        calls++
        if (failing && options.key === 'block:b') return ['']
        return fake(texts, options)
      } })
    assert.equal(await run(), false)
    const saved = await readJSON(join(directory, 'catalog.json'))
    assert.deepEqual(saved.documents['posts:sample'].en.published, initial.published)
    assert.deepEqual(saved.documents['posts:sample'].en.segments.title.texts, ['en:新标题'])
    const job = (await readJSON(join(directory, 'jobs.json')))['posts:sample:en']
    assert.equal(job.failedSegment, 'block:b')
    assert.equal(job.expectedSlots, 1)
    assert.equal(job.retryBlocked, true)
    const before = calls
    assert.equal(await run(), false)
    assert.equal(calls, before)
    // A changed source revision reopens automatic processing, reusing the valid title.
    source.content.blocks[1] = block('b', rich('再次更新'))
    failing = false
    assert.equal(await run(), true)
    assert.equal(calls, before + 1)
    assert.equal((await readJSON(join(directory, 'jobs.json')))['posts:sample:en'].revisionAttempts, 1)
  } finally { await rm(directory, { recursive: true, force: true }) }
})

test('transient job failures stop after three scans of the same revision', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'translate-recovery-'))
  try {
    const source = makeSource()
    let calls = 0
    const run = () => translateKind({ directory, client: mockClient(source), values: { kind: 'posts', all: true, locale: 'en' },
      translatorFactory: () => async () => { calls++; throw new Error('private network details') } })
    for (let i = 0; i < 5; i++) assert.equal(await run(), false)
    assert.equal(calls, 3)
    const raw = await readFile(join(directory, 'jobs.json'), 'utf8')
    assert.ok(!raw.includes('private network details'))
    assert.equal(JSON.parse(raw)['posts:sample:en'].revisionAttempts, 3)
  } finally { await rm(directory, { recursive: true, force: true }) }
})
