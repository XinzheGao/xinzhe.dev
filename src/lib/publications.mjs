import { plainText } from './notion-client.mjs'

function publication({ properties: fields }) {
  const text = (key) => plainText(fields[key]?.title || fields[key]?.rich_text).trim()
  const slug = text('链接名')
  const title = text('论文标题')
  const date = text('发表时间')
  const authors = text('作者').split(/[；;\n]/).map(name => name.trim()).filter(Boolean)
  const lang = fields['论文语言']?.select?.name
  const conference = text('发表会议')
  const url = fields['论文原文']?.url || fields.PDF?.url
  const abstract = { 'zh-CN': text('中文摘要'), en: text('英文摘要'), ja: text('日文摘要') }
  const first = fields['起始页']?.number
  const last = fields['结束页']?.number
  const doi = text('DOI')
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !title || !authors.length || !lang ||
      !/^\d{4}(?:\/(?:0[1-9]|1[0-2]))?$/.test(date) || !conference ||
      !/^https?:\/\//i.test(url) || !Object.values(abstract).some(Boolean)) return null
  return {
    slug, title, date, authors, conference, lang, url, abstract,
    venue: text('会议简称与编号') || conference,
    source: text('来源') || new URL(url).hostname,
    ...(doi && { doi }),
    ...(Number.isInteger(first) && Number.isInteger(last) && last >= first && { pages: [first, last] })
  }
}

export function readPublications(rows, snapshot) {
  const entries = new Map()
  const order = new Map(snapshot.map((item, index) => [item.slug, index]))
  for (const row of rows) {
    const paper = publication(row)
    if (!paper) {
      const slug = plainText(row.properties['链接名']?.rich_text).trim()
      const original = snapshot.find(item => item.slug === slug)
      if (original) entries.set(slug, original)
      console.warn('Research: incomplete published record')
      continue
    }
    if (entries.has(paper.slug)) throw new Error('Duplicate publication slug')
    entries.set(paper.slug, paper)
  }
  return [...entries.values()].sort((a, b) =>
    b.date.localeCompare(a.date) || (order.get(a.slug) ?? Infinity) - (order.get(b.slug) ?? Infinity) ||
    a.slug.localeCompare(b.slug))
}
