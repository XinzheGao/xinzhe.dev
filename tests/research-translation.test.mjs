import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { researchEntries, withAbstracts } from '../src/lib/translations/research.mjs'
import { translateKind } from '../src/lib/translations/runner.mjs'
import { readJSON } from '../src/lib/translations/store.mjs'
import { SCAN_KINDS } from '../src/lib/translations/scan.mjs'

test('research only translates missing published abstracts, preserves manual text and rejects stale results', async () => {
  assert.ok(SCAN_KINDS.includes('research'))
  const directory = await mkdtemp(join(tmpdir(), 'papers-'))
  const field = plain_text => ({ rich_text: [{ plain_text }] })
  const fields = { 状态: { status: { name: '已发布' } }, 链接名: field('sample'), 中文摘要: field('研究结果') }
  const rows = [{ id: 'page', properties: fields, last_edited_time: '2026-12-19' }]
  const client = { research: async () => researchEntries(rows) }
  const calls = []
  const run = () => translateKind({
    directory, client, values: { kind: 'research' },
    translatorFactory: () => async (texts, { locale, academic }) => {
      assert.equal(academic, true)
      assert.deepEqual(texts, ['研究结果'])
      calls.push(locale)
      return [locale + ' result']
    }
  })
  try {
    fields.英文摘要 = field('original')
    fields.日文摘要 = field('原文')
    assert.equal(await run(), true)
    assert.deepEqual(calls, [])
    delete fields.日文摘要
    assert.equal(await run(), true)
    assert.deepEqual(calls, ['ja'])
    delete fields.英文摘要
    assert.equal(await run(), true)
    assert.equal(await run(), true)
    assert.deepEqual(calls, ['ja', 'en'])
    const catalog = await readJSON(join(directory, 'catalog.json'))
    const display = (en = '') => withAbstracts([{ slug: 'sample', abstract: { 'zh-CN': '研究结果', en, ja: '' } }], rows, catalog)[0].abstract
    assert.equal(display().ja, 'ja result')
    assert.equal(display().en, 'en result')
    assert.equal(display('manual').en, 'manual')
    fields.中文摘要 = field('已修改')
    assert.equal(display().ja, '')
    fields.状态.status.name = '草稿'
    assert.deepEqual(researchEntries(rows), [])
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
