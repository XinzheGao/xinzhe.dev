import { IdentityData } from '@/components/identity-data'
import { ScrollArea } from '@/components/scroll-area'
import { FloatingHeader } from '@/components/floating-header'
import { PageTitle } from '@/components/page-title'
import { getLocale } from '@/lib/locale-server'
import { metadata as buildMetadata, absolute, person, researchTitle } from '@/lib/identity'

import Link from '@/components/locale-link'
import { getPapers } from '@/lib/research'
import { SITE } from '@/lib/site'

const summary = {
  'zh-CN': '高信哲（Xinzhe Gao）在第一工科大学参与的研究，涵盖游戏 NPC 人格建模、大语言模型对话生成与分布式物联网。',
  en: 'Research by Xinzhe Gao (高信哲) at Daiichi Institute of Technology on NPC personalities, LLM dialogue and decentralized IoT.',
  ja: '第一工科大学の高 信哲（Xinzhe Gao）によるゲームNPCの人格モデル、大規模言語モデルを用いた対話生成、分散型IoTに関する研究です。'
}

export async function generateMetadata() {
  const locale = await getLocale()
  return buildMetadata('/research', { title: researchTitle(locale), description: summary[locale] })
}

export default async function Research() {
  const locale = await getLocale()
  const papers = await getPapers()
  const title = researchTitle(locale)
  const item = {
    '@type': 'CollectionPage', name: title, inLanguage: locale,
    hasPart: papers.map(paper => ({
      '@type': 'ScholarlyArticle', headline: paper.title, url: absolute('/research/' + paper.slug, locale), isPartOf: { '@type': 'CreativeWork', name: paper.venue },
      author: paper.authors.map(name => ['高 信哲', 'Xinzhe Gao'].includes(name)
        ? { ...person(locale), name } : { '@type': 'Person', name })
    }))
  }
  return (
    <ScrollArea className="flex flex-col" hasScrollTitle>
      <IdentityData path="/research" title={title} item={item} />
      <FloatingHeader backHref="/about" scrollTitle={title} />
      <div className="content-wrapper">
        <div className="content">
          <PageTitle title={title} />
          <p>{summary[locale]}</p>
          <p className="mt-2 mb-8">
            <a className="underline underline-offset-4" href={SITE.scholar}>Google Scholar ↗</a>
          </p>
          {papers.map(paper => (
            <section key={paper.title} className="mb-6">
              <p className="mb-1 text-sm text-gray-500 dark:text-zinc-400">{paper.venue}</p>
              <h2 lang={paper.lang}>
                <Link className="underline underline-offset-4" href={'/research/' + paper.slug}>{paper.title}</Link>
              </h2>
              <p className="mt-1 text-sm">{paper.authors.join(' · ')}</p>
            </section>
          ))}
        </div>
      </div>
    </ScrollArea>
  )
}
