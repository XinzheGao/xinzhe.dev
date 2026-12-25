import { withRetry } from './retry.mjs'
import { createHash } from 'node:crypto'

const attempts = new Map()
const active = new Map()

// Per-instance burst guard. Use an edge rate rule for a deployment-wide limit.
function limited(ip) {
  const now = Date.now()
  for (const [key, entry] of attempts) if (entry.until <= now) attempts.delete(key)
  if (!attempts.has(ip)) {
    if (attempts.size >= 4096) return true
    attempts.set(ip, { count: 0, until: now + 60000 })
  }
  return ++attempts.get(ip).count > 5
}

function validate(input) {
  if (!input || input.website || !['id','name','email','message'].every(k => typeof input[k] === 'string')) return
  const { id } = input
  const name = input.name.trim()
  const email = input.email.trim()
  const message = input.message.trim()
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id)) return
  if (!name || name.length > 80 || /[\r\n]/.test(name) || !message || message.length > 3000) return
  if (email.length > 254 || !/^[a-z0-9_+.%'-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email)) return
  const key = createHash('sha256').update(JSON.stringify([id, name, email, message])).digest('hex')
  return { key, name, email, message }
}

function richText(text) {
  // Bound each Notion span without splitting a surrogate pair.
  return text.match(/[\s\S]{1,1000}/gu).map(content => ({ type: 'text', text: { content } }))
}

async function deliver({ key, name, email, message }, env, send) {
  const source = env.CONTACT_DATA_SOURCE_ID
  async function request(url, headers, body, method = 'POST') {
    // Only replay reads, status updates and mail with a stable idempotency key.
    // A timed-out Notion page creation may already have succeeded.
    const repeatable = method === 'PATCH' || url.endsWith('/query') || Boolean(headers['Idempotency-Key'])
    return withRetry(signal => send(url, {
      method, redirect: 'error', cache: 'no-store', signal,
      headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body)
    }), { attempts: repeatable ? 3 : 1, timeout: 4000, maxWait: 2000 })
  }
  const notion = (path, body, method) => request('https://api.notion.com/v1/' + path, {
    Authorization: 'Bearer ' + env.CONTACT_NOTION_TOKEN, 'Notion-Version': '2025-09-03'
  }, body, method)
  const { results } = await notion('data_sources/' + source + '/query', {
    filter: { property: '来信编号', rich_text: { equals: key } }, page_size: 1
  })
  if (results[0]?.properties?.邮件状态?.select?.name === '已提交') return
  const page = results[0] ?? await notion('pages', {
    parent: { type: 'data_source_id', data_source_id: source },
    properties: {
      姓名: { title: richText(name) }, 邮箱: { email }, 留言: { rich_text: richText(message) },
      收到时间: { date: { start: new Date().toISOString() } }, 回复状态: { select: { name: '未回复' } },
      邮件状态: { select: { name: '待投递' } }, 来信编号: { rich_text: richText(key) }
    }
  })
  if (!page.id) throw new Error('Missing receipt')
  let submitted = false
  try {
    const receipt = await request('https://api.resend.com/emails', {
      Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Idempotency-Key': 'contact/' + key
    }, {
      from: env.CONTACT_FROM, to: [env.CONTACT_TO], reply_to: email,
      subject: 'xinzhe.dev · 新私信', text: ['姓名：' + name, '回复邮箱（访客填写）：' + email, '', message].join('\n')
    })
    submitted = Boolean(receipt.id)
    if (!submitted) throw new Error('Missing receipt')
  } finally {
    await notion('pages/' + page.id, {
      properties: { 邮件状态: { select: { name: submitted ? '已提交' : '投递异常' } } }
    }, 'PATCH').catch(() => console.warn('Contact delivery status update failed'))
  }
}

export async function handleContact(request, env = process.env, send = fetch) {
  const reply = status => Response.json({ received: status === 200 }, {
    status, headers: { 'Cache-Control': 'no-store' }
  })
  if (request.headers.get('origin') !== new URL(request.url).origin) return reply(403)
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return reply(415)
  if (Number(request.headers.get('content-length')) > 24576) return reply(413)
  const ip = request.headers.get('x-real-ip') || 'unknown'
  if (limited(ip)) return reply(429)
  let letter
  try {
    const bytes = await new Response(request.body).bytes()
    if (bytes.length > 24576) return reply(413)
    letter = validate(JSON.parse(new TextDecoder().decode(bytes)))
  } catch { return reply(400) }
  if (!letter) return reply(400)
  if (!['CONTACT_DATA_SOURCE_ID','CONTACT_NOTION_TOKEN','RESEND_API_KEY','CONTACT_FROM','CONTACT_TO']
    .every(k => env[k]?.trim())) return reply(503)
  try {
    if (!active.has(letter.key)) {
      active.set(letter.key, deliver(letter, env, send).finally(() => active.delete(letter.key)))
    }
    await active.get(letter.key)
    return reply(200)
  } catch { return reply(503) }
}
