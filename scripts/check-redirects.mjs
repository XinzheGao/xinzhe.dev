import assert from 'node:assert/strict'
import registry from '../src/lib/writing-routes.json' with { type: 'json' }
const origin = 'http://127.0.0.1:3191'
let count = 0
for (const [key, { slug, history }] of Object.entries(registry)) {
  for (const prefix of ['', '/en', '/ja']) {
    for (const alias of [key, ...history]) {
      const url = origin + prefix + '/writing/' + alias + '?ref=original'
      const res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(15000) })
      assert.equal(res.status, 308, url)
      assert.equal(new URL(res.headers.get('location'), url).href, origin + prefix + '/writing/' + slug + '?ref=original')
      count++
    }
  }
}
console.log(count + ' permanent redirects verified')
