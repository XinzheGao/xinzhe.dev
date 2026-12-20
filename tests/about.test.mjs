import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createNotionClient } from '../src/lib/notion-client.mjs'
import { SCAN_KINDS } from '../src/lib/translations/scan.mjs'
import { translateKind } from '../src/lib/translations/runner.mjs'

function row(key, order, status = '已发布') {
  return { id: key, last_edited_time: '2026-12-20', properties: {
    标题: { title: [{ plain_text: key === 'me' ? '关于我' : '关于本站' }] },
    状态: { status: { name: status } }, 模块标识: { rich_text: [{ plain_text: key }] },
    展示顺序: { number: order }
  } }
}
const source = results => createNotionClient({
  token: 'test', sources: { about: 'sections' }, fetcher: async url => {
    assert.match(url, /data_sources\/sections\/query$/)
    return Response.json({ results })
  }
})

test('About respects publication state, preview, order and unique keys', async () => {
  const rows = [row('site', 2), row('me', 1), row('other', 0), { ...row('me', 3), in_trash: true }]
  const client = source(rows)
  assert.deepEqual((await client.about()).map(x => x.slug), ['me', 'site'])
  assert.equal((await client.about(false, 'site')).length, 1)
  rows[1] = row('me', 1, '草稿')
  assert.equal((await client.about()).length, 1)
  assert.equal((await client.about(true)).length, 2)
  rows.push(row('site', 3))
  await assert.rejects(client.about(), /重复/)
})

test('About translates each section independently and preserves table links', async t => {
  assert.ok(SCAN_KINDS.includes('about'))
  const directory = await mkdtemp(join(tmpdir(), 'about-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const client = source([row('me', 1), row('site', 2)])
  let body = '简介'
  client.blocks = async id => [{ id, type: 'table_row', table_row: { cells: [[{
    type: 'text', text: { content: id === 'me' ? body : '框架', link: { url: 'https://nextjs.org/' } }
  }]] } }]
  const calls = []
  const run = () => translateKind({ directory, client, values: { kind: 'about' },
    translatorFactory: () => async (texts, { locale }) => {
      calls.push(...texts)
      return texts.map(text => locale + text)
    } })
  assert.ok(await run())
  calls.length = 0
  body = '新简介'
  assert.ok(await run())
  assert.deepEqual(calls, ['新简介', '新简介'])
  const { documents } = JSON.parse(await readFile(join(directory, 'catalog.json')))
  for (const lang of ['en', 'ja']) {
    const cell = documents['about:site'][lang].published.document.content.blocks[0].table_row.cells[0][0]
    assert.equal(cell.text.content, lang + '框架')
    assert.equal(cell.text.link.url, 'https://nextjs.org/')
  }
})
