import test from 'node:test'
import assert from 'node:assert/strict'
import { tabTitle, articleDescription } from '../src/lib/seo.mjs'
import { languageAlternates } from '../src/lib/locale-routing.mjs'

test('short localized tabs leave content titles intact', () => {
  for (const [path, ...titles] of [
    ['/', '高信哲', '高信哲', 'Xinzhe Gao'],
    ['/writing', '文章', '記事', 'Articles'],
    ['/research', '学术', '研究業績', 'Research'],
    ['/about', '关于', '概要', 'About'],
    ['/writing/post-34', 'LLM', 'LLM', 'LLM'],
    ['/writing/series/abc', 'LLM', 'LLM', 'LLM']
  ]) {
    assert.deepEqual(['zh-CN', 'ja', 'en'].map(locale => tabTitle(path, locale, 'LLM')), titles)
  }
})

test('manual summaries win and generated summaries use only localized prose', () => {
  const content = { blocks: [
    { type: 'code', code: { rich_text: [{ plain_text: 'ignore' }] } },
    { type: 'paragraph', paragraph: { rich_text: [{ plain_text: '本文は' }, { text: { content: '日本語です。' } }] } }
  ] }
  assert.equal(articleDescription({ content, seo: { description: '手動' } }), '手動')
  assert.equal(articleDescription({ content, contentLocale: 'ja' }), '本文は日本語です。')
  assert.equal(articleDescription({ title: 'Code' }), 'Code')
  content.blocks[1].paragraph.rich_text = [{ plain_text: '😀'.repeat(130) }]
  assert.equal(articleDescription({ content }), '😀'.repeat(99) + '…')
})

test('unpublished locales are omitted from alternate links', () => {
  const path = '/writing/post-34'
  assert.deepEqual(languageAlternates(path, 'ja', ['zh-CN', 'ja']), {
    canonical: '/ja' + path, languages: { 'zh-CN': path, ja: '/ja' + path, 'x-default': path }
  })
})
