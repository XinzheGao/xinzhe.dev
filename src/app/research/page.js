import { IdentityData } from '@/components/identity-data'
import { ScrollArea } from '@/components/scroll-area'
import { FloatingHeader } from '@/components/floating-header'
import { PageTitle } from '@/components/page-title'
import { getLocale } from '@/lib/locale-server'
import { metadata as buildMetadata, person, researchTitle } from '@/lib/identity'

const lab = 'https://ubi.uc4.net/2023/10/%E8%AB%96%E6%96%87%E6%8E%A1%E6%8A%9Ecyberscitech2023/'
const papers = [
  {
    title: 'TIPI-Jに基づく大規模言語モデルを用いたゲームNPC人格対話生成に関する研究',
    venue: 'JSSST 2026 · 7a-1-R / 4-P', authors: ['高 信哲', '小林 篤史'],
    url: 'https://jssst.or.jp/files/user/taikai/2026/papers/7a-1-R.pdf'
  },
  {
    title: 'ゲームNPC対話生成のためのTIPIを用いたパーソナリティモデルの基礎検討',
    venue: 'IPSJ 2026 · 5V-03', authors: ['高 信哲', '小林 篤史'],
    url: 'https://www.ipsj.or.jp/event/taikai/88/WEB/data/pdf/5V-03.html'
  },
  {
    title: 'Design and Implementation of a UPOD for Decentralized IoT Data Platform Based on the ActivityPub Protocol',
    venue: 'IEEE CyberSciTech 2023', authors: ['Yunhao Ni', 'Tao Zhou', 'Xinzhe Gao', 'Hong Chen'], url: lab
  },
  {
    title: 'Smart Home Integration and Data Sharing with ActivityPub and UPOD',
    venue: 'IEEE CyberSciTech 2023', authors: ['Tao Zhou', 'Yunhao Ni', 'Xinzhe Gao', 'Hong Chen'], url: lab
  }
]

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
  const title = researchTitle(locale)
  const item = {
    '@type': 'CollectionPage', name: title, inLanguage: locale,
    hasPart: papers.map(paper => ({
      '@type': 'ScholarlyArticle', headline: paper.title, isPartOf: { '@type': 'CreativeWork', name: paper.venue },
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
          <p className="mb-6">{summary[locale]}</p>
          {papers.map(paper => (
            <section key={paper.title} className="mb-6">
              <p className="mb-1 text-sm text-gray-500 dark:text-zinc-400">{paper.venue}</p>
              <h2 lang={paper.url === lab ? 'en' : 'ja'}>
                <a className="underline underline-offset-4" href={paper.url}>{paper.title}</a>
              </h2>
              <p className="mt-1 text-sm">{paper.authors.join(' · ')}</p>
            </section>
          ))}
        </div>
      </div>
    </ScrollArea>
  )
}
