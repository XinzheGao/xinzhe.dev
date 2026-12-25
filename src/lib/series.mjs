// Only group visible posts, newest first. Notion option IDs survive renames.
export function seriesSlug(series) {
  if (!series?.id) return null
  const id = /^[a-zA-Z0-9-]+$/.test(series.id)
    ? series.id
    : '_' + Array.from(series.id, c => c.codePointAt(0).toString(16)).join('-')
  return 'series/' + id
}

const names = new Map([
  ['2eafe8d3-2b7b-415f-9780-6fe1be0877dc', { en: 'LLMs and Game NPC Research', ja: '大規模言語モデルとゲームNPCの研究' }],
  ['b3cac551-f4bc-4c52-a185-d4057c36c7fd', { en: 'Docker Study Notes', ja: 'Docker 学習ノート' }]
])

export function seriesTitle(series, locale) {
  const title = names.get(series.id)?.[locale]
  if (title) return title
  if (series.name === '本科研究手记') {
    if (locale === 'ja') return '学部研究ノート'
    if (locale === 'en') return 'Undergraduate Research Notes'
  }
  return series.name
}

export function groupWriting(posts, locale) {
  const folders = new Map()
  const entries = []
  for (const post of posts) {
    const slug = seriesSlug(post.series)
    if (!slug) {
      entries.push(post)
      continue
    }
    if (!folders.has(slug)) {
      const folder = { slug, title: seriesTitle(post.series, locale), date: post.date, sys: post.sys, members: [] }
      folders.set(slug, folder)
      entries.push(folder)
    }
    folders.get(slug).members.push(post)
  }
  for (const folder of folders.values()) {
    folder.members.sort((a, b) =>
      (a.seriesOrder ?? Infinity) - (b.seriesOrder ?? Infinity) || a.slug.localeCompare(b.slug)
    )
  }
  return { entries, folders }
}
