import { plainText, visiblePage } from '../notion-client.mjs'
import { sourceHash } from './core.mjs'

export function researchEntries(rows) {
  const entries = new Map()
  for (const row of rows.filter(page => visiblePage(page))) {
    const text = key => plainText(row.properties[key]?.rich_text).trim()
    const slug = text('链接名')
    const description = text('中文摘要')
    if (!slug || !description) continue
    if (entries.has(slug)) throw new Error('Duplicate publication slug')
    entries.set(slug, {
      id: row.id, slug, description,
      sys: { publishedAt: row.last_edited_time, manual: { en: text('英文摘要'), ja: text('日文摘要') } }
    })
  }
  return [...entries.values()]
}

// Bind generated abstracts to the exact Chinese revision and page, even if a slug is reused.
export function withAbstracts(papers, rows, catalog) {
  const entries = new Map(researchEntries(rows).map(entry => [entry.slug, entry]))
  return papers.map(paper => {
    const source = entries.get(paper.slug)
    if (!source || source.description !== paper.abstract['zh-CN']) return paper
    const abstract = { ...paper.abstract }
    const revision = sourceHash(source)
    for (const locale of ['en', 'ja']) {
      const saved = catalog.documents[`research:${paper.slug}`]?.[locale]?.published
      if (!abstract[locale] && saved?.sourceHash === revision && saved.document.description)
        abstract[locale] = saved.document.description
    }
    return { ...paper, abstract }
  })
}
