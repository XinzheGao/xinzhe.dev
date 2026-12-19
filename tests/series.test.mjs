import test from 'node:test'
import assert from 'node:assert/strict'
import { mapPost } from '../src/lib/notion-client.mjs'
import { groupWriting } from '../src/lib/series.mjs'

function post(slug, order, status = '已发布', preview = false, date = '2025-01-01', name = 'Test') {
  return mapPost({ id: slug, properties: {
    标题: { title: [{ plain_text: slug }] },
    链接名: { formula: { type: 'string', string: slug } },
    状态: { status: { name: status } },
    发布日期: { date: { start: date } },
    合集: { select: order === undefined ? null : { id: 'a/b', name } },
    合集序号: { number: order }
  } }, preview, new Date('2026-01-01'))
}

test('public folders exclude drafts and scheduled posts, including counts and direct lookup', () => {
  const drafts = Array.from({ length: 7 }, (_, i) => post('p' + i, i + 1, '草稿'))
  const hidden = [...drafts, post('later', 8, '已发布', false, '2030-01-01')].filter(Boolean)
  assert.equal(groupWriting(hidden).folders.size, 0)
  assert.equal(groupWriting([...hidden, post('live', 2)]).entries[0].members.length, 1)
  assert.equal(groupWriting(drafts.map((_, i) => post('p' + i, i + 1, '草稿', true))).entries[0].members.length, 7)
})

test('one stable folder at latest date, numeric order, independent article unchanged', () => {
  const single = post('solo')
  const list = [post('last', 10, '已发布', false, '2025-12-01'), single, post('early', 2), post('extra', null)]
  const { entries } = groupWriting(list)
  assert.equal(entries.length, 2)
  assert.equal(entries[1], single)
  assert.equal(entries[0].date, '2025-12-01')
  assert.deepEqual(entries[0].members.map(item => item.slug), ['early', 'last', 'extra'])
  const renamed = post('early', 2, '已发布', false, '2025-01-01', 'New')
  assert.equal(groupWriting([renamed]).entries[0].slug, entries[0].slug)
})
