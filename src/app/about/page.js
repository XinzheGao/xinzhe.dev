import { metadata as buildMetadata, introduction, researchTitle } from '@/lib/identity'
import { localePath } from '@/lib/locale-routing.mjs'
import { getLocale } from '@/lib/locale-server'
import { IdentityData } from '@/components/identity-data'
import { TranslationNotice } from '@/components/preferences'
import { Text } from '@/components/preferences'
import { ScrollArea } from '@/components/scroll-area'
import { FloatingHeader } from '@/components/floating-header'
import { PageTitle } from '@/components/page-title'
import { NotionContent } from '@/components/notion-content'
import { getPage, getPageSeo } from '@/lib/content'

export default async function About() {
  const page = await getPage('about')
  const locale = await getLocale()

  return (
    <ScrollArea className="flex flex-col" hasScrollTitle>
      <IdentityData path="/about" title="高信哲 · Xinzhe Gao" />
      <FloatingHeader backHref="/" scrollTitle={<Text id="about" />} />
      <div className="content-wrapper">
        <div className="content">
          <PageTitle title={<Text id="about" />} />
          <TranslationNotice missing={page?.translationMissing} />
          <div lang={page?.contentLocale}>
            <NotionContent content={introduction(page?.content)} />
          </div>
          <a className="underline underline-offset-4" href={localePath('/research', locale)}>{researchTitle(locale)}</a>
        </div>
      </div>
    </ScrollArea>
  )
}

export async function generateMetadata() {
  const page = await getPageSeo('about')
  if (!page) return null
  return buildMetadata('/about', page.seo)
}
