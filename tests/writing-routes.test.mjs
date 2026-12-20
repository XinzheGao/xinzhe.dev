import test from 'node:test'
import assert from 'node:assert/strict'
import { assignAddress, publicSlug, stableKey, routeIndex, validAddress } from '../src/lib/writing-routes.mjs'
import registry from '../src/lib/writing-routes.json' with { type: 'json' }

test('each writing URL maps back to one translation and counter ID', () => {
  for (const [key, { slug, history }] of Object.entries(registry)) {
    for (const alias of [key, slug, ...history]) {
      assert.equal(stableKey(alias), key)
      assert.equal(publicSlug(alias), slug)
    }
  }
  assert.equal(stableKey('post-99999'), 'post-99999')
  assert.equal(publicSlug('series/abc'), 'series/abc')
})
test('renames reserve every previous address and resolve without chains', () => {
  const routes = {}
  for (const name of ['first', 'second', 'third']) assignAddress(routes, 'post-1', name)
  for (const alias of ['post-1','first','second','third']) {
    assert.equal(routeIndex(routes).get(alias).slug, 'third')
    assert.throws(() => assignAddress(routes, 'post-2', alias))
  }
  for (const slug of ['series', 'post-77', '../escape', 'Bad Slug', 'two--parts', 'a'.repeat(81)]) {
    assert.equal(validAddress(slug), false)
  }
})
