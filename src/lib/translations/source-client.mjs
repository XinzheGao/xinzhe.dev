import { researchEntries } from './research.mjs'
import { createNotionClient } from '../notion-client.mjs'

// Use the same explicit data sources in local and GitHub workers.
export function createTranslationSourceClient(env = process.env) {
  const client = createNotionClient({
    token: env.NOTION_API_TOKEN,
    sources: Object.fromEntries(
      ['posts', 'pages', 'projects', 'thoughts', 'journey', 'research', 'changelog', 'about'].map((kind) => [
        kind,
        env[`NOTION_${kind.toUpperCase()}_DATA_SOURCE_ID`]?.trim()
      ])
    )
  })
  return {
    ...client,
    async research(_preview, slug) {
      return researchEntries(await client.research(slug))
    }
  }
}
