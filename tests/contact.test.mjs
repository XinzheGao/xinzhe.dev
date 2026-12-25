import test from 'node:test'
import assert from 'node:assert/strict'
import { handleContact } from '../src/lib/contact.mjs'

const origin = 'https://example.com'
const env = { CONTACT_TO: 'owner@example.com', CONTACT_FROM: 'site@example.com',
  CONTACT_NOTION_TOKEN: 'mock', CONTACT_DATA_SOURCE_ID: 'inbox', RESEND_API_KEY: 'mock' }
const letter = { id: crypto.randomUUID(), name: '测试', email: 'visitor@example.org', message: '你好🌱'.repeat(750) }
function post(data, send, ip, config = env, source = origin) {
  return handleContact(new Request(origin + '/api/contact', {
    method: 'POST', headers: { origin: source, 'content-type': 'application/json', 'x-real-ip': ip },
    body: JSON.stringify(data)
  }), config, send)
}

test('store privately, retry email using the same key and record, never trust client recipient', async () => {
  let row
  let creates = 0
  const keys = []
  const send = async (url, init) => {
    const body = JSON.parse(init.body)
    if (url.endsWith('/query')) return Response.json({ results: row ? [row] : [] })
    if (url.endsWith('/pages')) {
      creates++
      row = { ...body, id: 'page' }
      return Response.json(row)
    }
    if (init.method === 'PATCH') {
      Object.assign(row.properties, body.properties)
      return Response.json(row)
    }
    assert.equal(body.reply_to, letter.email)
    assert.deepEqual(body.to, [env.CONTACT_TO])
    assert.ok(body.text.endsWith(letter.message))
    keys.push(init.headers['Idempotency-Key'])
    return keys.length <= 3 ? new Response('', { status: 503 }) : Response.json({ id: 'ok' })
  }
  const attempt = () => post({ ...letter, to: 'bad@example.com' }, send, 'first')
  assert.equal((await attempt()).status, 503)
  assert.equal(row.properties.邮件状态.select.name, '投递异常')
  assert.equal(row.properties.留言.rich_text.map(t => t.text.content).join(''), letter.message)
  for (const response of await Promise.all([attempt(), attempt()])) assert.equal(response.status, 200)
  assert.deepEqual(await (await attempt()).json(), { received: true })
  assert.equal(creates, 1)
  assert.equal(keys.length, 4)
  assert.equal(new Set(keys).size, 1)
  assert.equal(row.properties.邮件状态.select.name, '已提交')
})

test('reject invalid submissions, cross-origin requests and incomplete configuration', async () => {
  let count = 0
  const send = () => { count++ }
  for (const patch of [{ message: ' ' }, { email: 'a@a.org\nbcc:x' }, { website: 'spam' }, { message: 'a'.repeat(3001) }])
    assert.equal((await post({ ...letter, ...patch }, send, 'invalid')).status, 400)
  assert.equal((await post(letter, send, 'other', env, 'https://other.example')).status, 403)
  assert.equal((await post(letter, send, 'other', {})).status, 503)
  assert.equal(count, 0)
})

test('Notion failure stops mail and repeated attempts are throttled', async () => {
  const urls = []
  const send = url => { urls.push(url); return new Response('', { status: 403 }) }
  for (let i = 0; i < 6; i++) assert.equal((await post(letter, send, 'burst')).status, i === 5 ? 429 : 503)
  assert.equal(urls.length, 5)
  assert.ok(urls.every(url => url.endsWith('/query')))
})

test('temporary mail outage recovers in one submission without a second Notion row', async () => {
  let creates = 0
  const keys = []
  const send = async (url, options) => {
    if (url.endsWith('/query')) return Response.json({ results: [] })
    if (url.endsWith('/pages')) { creates++; return Response.json({ id: 'one' }) }
    if (options.method === 'PATCH') return Response.json({})
    keys.push(options.headers['Idempotency-Key'])
    return keys.length === 1 ? new Response('', { status: 502 }) : Response.json({ id: 'mail' })
  }
  assert.equal((await post(letter, send, 'recover')).status, 200)
  assert.equal(creates, 1)
  assert.equal(keys.length, 2)
  assert.equal(new Set(keys).size, 1)
})

test('an ambiguous page creation failure is not automatically replayed', async () => {
  let creates = 0
  const send = async url => {
    if (url.endsWith('/query')) return Response.json({ results: [] })
    creates++
    throw new TypeError('fetch failed')
  }
  assert.equal((await post(letter, send, 'uncertain')).status, 503)
  assert.equal(creates, 1)
})
