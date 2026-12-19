import 'server-only'
import catalog from '../../translations/catalog.json'
import { withAbstracts } from './translations/research.mjs'
import { cache } from 'react'
import { createNotionClient } from './notion-client.mjs'
import { papers as snapshot } from './papers.mjs'
import { readPublications } from './publications.mjs'

export const getPapers = cache(async () => {
  const token = process.env.NOTION_API_TOKEN
  const research = process.env.NOTION_RESEARCH_DATA_SOURCE_ID?.trim()
  if (!token || !research) return snapshot
  const client = createNotionClient({
    token,
    sources: { research },
    fetcher: (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(6000) })
  })
  try {
    const rows = await client.research()
    const papers = withAbstracts(readPublications(rows, snapshot), rows, catalog)
    if (process.env.VERCEL_ENV === 'preview') console.info('Notion research records:', papers.length)
    return papers
  } catch (error) {
    console.warn('Research: using public snapshot', error.message)
    return snapshot
  }
})
