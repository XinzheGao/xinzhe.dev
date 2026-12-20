import { tabTitle } from './seo.mjs'
import 'server-only'
import { draftMode } from 'next/headers'
import { SITE } from './site'
import { languageAlternates, localePath } from './locale-routing.mjs'
import { getLocale } from './locale-server'

const copy = {
  'zh-CN': {
    name: '高信哲',
    intro: '高信哲（Xinzhe Gao）的个人网站，分享大语言模型、AI Agent、游戏 NPC 人格建模研究与开发实践。',
    bio: '认识高信哲（Xinzhe Gao），了解他在日本第一工科大学的研究、学术发表和个人项目。',
    research: '学术成果', og: 'zh_CN'
  },
  en: {
    name: 'Xinzhe Gao',
    intro: 'Xinzhe Gao (高信哲) shares research and projects on large language models, AI agents and personality modeling for game NPCs.',
    bio: 'Meet Xinzhe Gao (高信哲) and explore his research at Daiichi Institute of Technology, publications and projects.',
    research: 'Publications', og: 'en_US'
  },
  ja: {
    name: '高信哲',
    intro: '高信哲（コウシンテツ）の個人サイト。大規模言語モデル、AIエージェント、ゲームNPCの人格モデリングに関する研究と開発の記録です。',
    bio: '高信哲（コウシンテツ）のプロフィール。第一工科大学での研究、学会発表、個人開発を紹介します。',
    research: '研究業績', og: 'ja_JP'
  }
}

export const researchTitle = locale => copy[locale].research
export const absolute = (path, locale) => SITE.url + localePath(path, locale)

export function person(locale) {
  return {
    '@type': 'Person', '@id': SITE.url + '/#person', name: copy[locale].name,
    givenName: locale === 'en' ? 'Xinzhe' : '信哲', familyName: locale === 'en' ? 'Gao' : '高',
    alternateName: ['高信哲', '高 信哲', '信哲', 'Xinzhe Gao', 'Xinzhe', 'XinzheGao', 'Gao Xinzhe', 'コウシンテツ']
      .filter(name => name !== copy[locale].name),
    url: absolute('/about', locale), sameAs: [SITE.github, SITE.scholar],
    knowsAbout: ['Large language models', 'AI agents', 'NPC personality modeling', 'Dialogue generation'],
    affiliation: { '@type': 'CollegeOrUniversity', name: '第一工科大学' }
  }
}

// Expand only the original greeting. Never mutate cached Notion blocks or rewrite new introductions.
export function introduction(content) {
  if (!content?.blocks) return content
  const index = content.blocks.findIndex(block => block.type === 'paragraph')
  if (index < 0) return content
  const blocks = [...content.blocks]
  const block = blocks[index]
  const rich = block.paragraph?.rich_text
  if (!rich?.length) return content
  const first = rich[0]
  const original = first.plain_text ?? first.text?.content
  if (!original) return content
  const expanded = original
    .replace(/^你好 👋 我是信哲(?=，)/, '你好 👋 我是高信哲（Xinzhe Gao）')
    .replace(/^Hello 👋 I'm Xinzhe(?=,)/, "Hello 👋 I'm Xinzhe Gao (高信哲)")
    .replace(/^こんにちは 👋 私は(?:信哲|高 ?信哲（Xinzhe Gao）)(?=です)/, 'こんにちは 👋 私は高信哲（コウシンテツ）')
  if (expanded === original) return content
  blocks[index] = { ...block, paragraph: { ...block.paragraph, rich_text: [{ ...first, plain_text: expanded }, ...rich.slice(1)] } }
  return { ...content, blocks }
}

export async function metadata(path, seo, available, article = {}) {
  const locale = await getLocale()
  const c = copy[locale]
  const title = tabTitle(path, locale, seo.pageTitle || seo.title)
  const shareTitle = path === '/' ? c.name : (seo.title || title)
  // Only replace generic defaults. Future custom descriptions remain editable in Notion.
  const defaults = [
    '关于 Xinzhe，以及最近的文章。', 'About Xinzhe, and recent articles.', 'Xinzheについて、そして最近の記事について。',
    '认识 Xinzhe，以及这个博客。', 'Get to know Xinzhe, and this blog.', 'Xinzhe と、このブログについて知る。'
  ]
  const fallback = path === '/' ? c.intro : path === '/about' ? c.bio : seo.description
  const description = !seo.description || defaults.includes(seo.description) ? fallback : seo.description
  const profile = absolute('/about', locale)
  const hidden = (await draftMode()).isEnabled || process.env.VERCEL_ENV === 'preview'
  return {
    title, description, authors: [{ name: c.name, url: profile }],
    alternates: languageAlternates(path, locale, available),
    ...((hidden || seo.translationMissing) && { robots: { index: false, follow: !hidden } }),
    openGraph: {
      title: shareTitle, description, siteName: '高信哲', locale: c.og, url: absolute(path, locale),
      type: 'website', ...article
    },
    twitter: { card: 'summary_large_image', title: shareTitle, description }
  }
}
