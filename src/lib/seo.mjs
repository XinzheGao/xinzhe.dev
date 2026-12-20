import { translate } from './i18n.mjs'
import { getNavigationPage } from './navigation.mjs'

const labels = {
  'zh-CN': { home: '高信哲' },
  en: { home: 'Xinzhe Gao', writing: 'Articles' },
  ja: { home: '高信哲', research: '研究業績', journey: '旅の記録', about: '概要' }
}

export function tabTitle(path, locale, title) {
  const slug = path === '/' ? 'home' : path.slice(1)
  if (!getNavigationPage(slug)) return title
  return labels[locale][slug] ?? translate(locale, slug)
}

// Use only published text in the current language. Never excerpt source code or media URLs.
export function articleDescription({ seo, content, contentLocale, title }) {
  if (seo?.description?.trim()) return seo.description
  const limit = contentLocale === 'en' ? 170 : 100
  let text = ''
  for (const block of content?.blocks ?? []) {
    if (!['paragraph', 'bulleted_list_item', 'numbered_list_item', 'quote'].includes(block.type)) continue
    const rich = block[block.type]?.rich_text ?? []
    const line = rich.map(part => part.plain_text ?? part.text?.content ?? '').join('')
      .replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim()
    if (!line) continue
    text += (text ? ' ' : '') + line
    if (text.length >= limit) break
  }
  const chars = Array.from(text)
  if (chars.length <= limit) return text || title
  const excerpt = chars.slice(0, limit - 1).join('')
  const sentence = excerpt.match(/^.*[。！？!?]|^.*\.(?=\s)/)?.[0]
  if (sentence && sentence.length >= limit / 2) return sentence
  const space = excerpt.lastIndexOf(' ')
  return (contentLocale === 'en' && space > limit / 2 ? excerpt.slice(0, space) : excerpt).trimEnd() + '…'
}
