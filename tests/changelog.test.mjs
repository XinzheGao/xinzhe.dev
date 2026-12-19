import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createNotionClient } from '../src/lib/notion-client.mjs'
import { SCAN_KINDS } from '../src/lib/translations/scan.mjs'
import { translateKind } from '../src/lib/translations/runner.mjs'

function row(number, status = '已发布', date = '2025-01-02') {
  return { id: String(number), last_edited_time: '2025-01-03', properties: {
    标题: { title: [{ plain_text: '更新' }] }, 状态: { status: { name: status } },
    编号: { unique_id: { number } }, 更新日期: { date: { start: date } }
  } }
}

test('changelog filters unpublished and scheduled rows and sorts same-day entries by number', async () => {
  const client = createNotionClient({ token: 'test', sources: { changelog: 'logs' },
    fetcher: async (url, options) => {
      assert.match(url, /data_sources\/logs\/query$/)
      assert.equal(JSON.parse(options.body).filter.and[0].status.equals, '已发布')
      return Response.json({ results: [row(1), row(2, '草稿'), row(3), row(4, '已发布', '2999-10-10'),
        row(5, '已发布', null), { ...row(6), archived: true }, row(7, '已发布', '2024-01-01')] })
    }
  })
  assert.deepEqual((await client.changelog()).map(r => r.slug), ['log-3', 'log-1', 'log-7'])
  assert.deepEqual((await client.changelog(false, 'log-1')).map(r => r.slug), ['log-1'])
})

test('scheduled translation covers titles and blocks in both languages and skips unchanged logs', async t => {
  assert.ok(SCAN_KINDS.includes('changelog'))
  const directory = await mkdtemp(join(tmpdir(), 'changelog-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const client = {
    changelog: async () => [{ slug: 'log-1', id: '1', title: '更新', sys: { publishedAt: '2025-01-03' } }],
    blocks: async () => [{ id: 'b', type: 'paragraph', paragraph: { rich_text: [{ type: 'text', text: { content: '正文' } }] } }]
  }
  let calls = 0
  const run = () => translateKind({ directory, client, values: { kind: 'changelog' },
    translatorFactory: () => async (texts, { locale }) => {
      calls++
      return texts.map(text => locale + text)
    }
  })
  assert.ok(await run())
  assert.ok(await run())
  assert.equal(calls, 4)
  const entry = JSON.parse(await readFile(join(directory, 'catalog.json'))).documents['changelog:log-1']
  for (const lang of ['en', 'ja']) {
    const doc = entry[lang].published.document
    assert.equal(doc.title, lang + '更新')
    assert.equal(doc.content.blocks[0].paragraph.rich_text[0].plain_text, lang + '正文')
  }
})
