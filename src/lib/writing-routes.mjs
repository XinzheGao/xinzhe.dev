import registry from './writing-routes.json' with { type: 'json' }

// The formula ID stays the key for Notion, translations and Supabase.
export function routeIndex(records) {
  const index = new Map()
  for (const [key, { slug, history }] of Object.entries(records)) {
    if (!/^post-\d+$/.test(key)) throw Error('Invalid writing ID')
    for (const alias of [key, slug, ...history]) {
      if (index.has(alias) || (alias !== key && !validAddress(alias))) throw Error('Invalid or reused writing address')
      index.set(alias, { key, slug })
    }
  }
  return index
}

export function validAddress(value) {
  return typeof value === 'string' && value.length <= 80 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
    && !/^(?:post-\d+|series|feed|rss|sitemap|api|preview|admin|new|edit|opengraph-image)$/.test(value)
}

const index = routeIndex(registry)
export const stableKey = slug => index.get(slug)?.key ?? slug
export const publicSlug = key => index.get(key)?.slug ?? key
export function publicPost(post) {
  return { ...post, slug: publicSlug(post.slug) }
}

export function assignAddress(records, key, slug) {
  const current = records[key]
  if (current?.slug === slug) return
  if (!validAddress(slug) || routeIndex(records).has(slug)) throw Error('Invalid or reserved slug')
  records[key] = { slug, history: current ? [...current.history, current.slug] : [] }
}

export function suggestAddress(post, english, records) {
  const words = (english || post.title).toLowerCase().match(/[a-z][a-z0-9]*/g) || []
  const terms = words.filter(word => !['a','an','and','of','for','the','to','in','with','using'].includes(word))
  const suffix = post.slug.slice(5)
  const base = terms.slice(0, 6).join('-').slice(0, 68).replace(/-+$/, '')
  const candidates = [terms.length >= 2 && base, base && base + '-' + suffix, 'article-' + suffix]
  const taken = routeIndex(records)
  return candidates.find(value => value && validAddress(value) && !taken.has(value))
}
