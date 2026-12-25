import { seriesTitle } from '../src/lib/series.mjs'

export function localizationIssues(pages, labels) {
  const issues = []
  for (const path of pages.keys()) {
    if (/^\/writing\/[^/]+$/.test(path)) {
      for (const locale of ['en', 'ja']) {
        if (!pages.has('/' + locale + path)) issues.push([path, '未发布译文 ' + locale])
      }
    }
    const match = path.match(/^\/(en|ja)\/writing\/series\/([^/]+)$/)
    if (match) {
      const [, locale, id] = match
      const original = labels.get(path.slice(3))
      const label = labels.get(path)
      if (!original || !label) continue
      const expected = seriesTitle({ id, name: original.title }, locale)
      if (expected !== original.title && (label.title !== expected || label.description !== expected))
        issues.push([path, '合集标题或摘要未同步 ' + locale])
      else if (expected === original.title && /\p{Script=Han}/u.test(original.title) && label.title === original.title)
        issues.push([path, '合集名称待校对 ' + locale])
    }
    if (/^\/en\/writing\/[^/]+$/.test(path) && /\p{Script=Han}/u.test(labels.get(path)?.title || ''))
      issues.push([path, '英文标题含汉字，待校对'])
  }
  return issues
}
