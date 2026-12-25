import { join } from 'node:path'
import { documentKey, policyHash, sourceHash, translateDocument, TranslationOutputError } from './core.mjs'
import { createTranslator } from './provider.mjs'
import { readJSON, writeJSON, stripMediaURLs } from './store.mjs'

// Legacy jobs lack a policy and per-revision counter. Do not automatically
// spend again on unchanged legacy output failures after upgrading the provider.
const MAX_REVISION_ATTEMPTS = 3
const OUTPUT_FAILURES = new Set(['shape', 'protected', 'incomplete', 'response-format', 'budget', 'http-permanent'])
const LEGACY_OUTPUT_ERRORS = new Set([
  'Invalid translation shape or empty text',
  'Translation changed protected code or link',
  'Translation response was incomplete'
])
const safeSegment = key => typeof key === 'string' &&
  /^(?:block:[a-zA-Z0-9-]{1,100}|title|seoTitle|description|defaultDescription|imageDescription)$/.test(key)
  ? key : undefined

// Caller owns the store lock, including across all kinds in a complete scan.
export async function translateKind({ directory, client, values, translatorFactory = createTranslator }) {
  const locales = values.locale ? [values.locale] : ['en', 'ja']

  const catalogPath = join(directory, 'catalog.json')
  const jobsPath = join(directory, 'jobs.json')
  const catalog = await readJSON(catalogPath, { version: 1, documents: {} })
  const jobs = await readJSON(jobsPath, {})
  const glossary = await readJSON(join(directory, 'glossary.json'), {})
  const verificationPath = join(directory, 'verification.json')
  const verification = await readJSON(verificationPath, {})
  const documents = await client[values.kind](false, values.slug)
  if (!documents.length && values.slug) throw new Error('No published Chinese document matches this slug')
  let translator
  const translate = async (...args) => {
    translator ??= translatorFactory()
    return translator(...args)
  }
  let failed = false
  for (const entry of documents) {
    const key = documentKey(values.kind, entry.slug)
    const research = values.kind === 'research'
    const targets = locales.filter(locale => !research || !entry.sys.manual[locale])
    if (!targets.length) {
      console.log(`${key}: keeping Notion abstracts`)
      continue
    }
    const document = research
      ? { id: entry.id, slug: entry.slug, description: entry.description }
      : values.kind === 'journey' ? entry : { ...entry, content: { blocks: await client.blocks(entry.id, true) } }
    // Refetch metadata after recursively loading blocks to avoid publishing a mixed revision.
    const [current] = await client[values.kind](false, entry.slug)
    if (!current || current.sys.publishedAt !== entry.sys.publishedAt) {
      console.error(`${key}: source changed while reading; retry on the next run`)
      failed = true
      continue
    }
    if (values['dry-run']) {
      console.log(JSON.stringify({ key, sourceHash: sourceHash(document), locales: targets }))
      continue
    }
    catalog.documents[key] ??= {}
    for (const locale of targets) {
      const jobKey = `${key}:${locale}`
      const previous = catalog.documents[key][locale]
      const providerVersion = `${process.env.TRANSLATION_BASE_URL || 'https://api.deepseek.com'}/${process.env.TRANSLATION_MODEL}`
      const revision = sourceHash(document)
      const policy = policyHash(locale, glossary[locale] || {}, providerVersion)
      if (
        previous?.published?.sourceHash === revision &&
        previous.published.policy === policy
      ) {
        console.log(`${jobKey}: unchanged`)
        continue
      }
      // A locked source needs a human decision, not a new job commit on every unchanged scan.
      if (
        previous?.status === 'needs-review' &&
        jobs[jobKey]?.sourceHash === revision &&
        jobs[jobKey]?.reviewedAtSnapshot === (previous.reviewedAt || null)
      ) {
        failed = true
        console.log(`${jobKey}: needs-review (unchanged)`)
        continue
      }
      const priorJob = jobs[jobKey]
      const sameRevision = priorJob?.sourceHash === revision &&
        (!priorJob.policy || priorJob.policy === policy)
      const revisionAttempts = sameRevision
        ? (priorJob.revisionAttempts ?? priorJob.attempts ?? 0) : 0
      // A single explicitly selected article AND locale is an operator retry.
      // A full scan (scheduled or manual) must not repeatedly bill a stuck revision.
      const targetedRetry = Boolean(values.slug && values.locale && !values.all)
      const blocked = priorJob?.retryBlocked || (!priorJob?.policy && LEGACY_OUTPUT_ERRORS.has(priorJob?.error))
      if (priorJob?.state === 'failed' && sameRevision && !targetedRetry &&
          (blocked || revisionAttempts >= MAX_REVISION_ATTEMPTS)) {
        failed = true
        console.log(`${jobKey}: automatic retry paused; select this document and locale to retry`)
        continue
      }
      const errors = priorJob?.errors || []
      jobs[jobKey] = {
        state: 'running',
        attempts: (priorJob?.attempts || 0) + 1,
        revisionAttempts: revisionAttempts + 1,
        startedAt: new Date().toISOString(),
        errors,
        sourceHash: revision,
        policy
      }
      await writeJSON(jobsPath, jobs)
      try {
        const result = await translateDocument({
          document,
          locale,
          previous,
          glossary: glossary[locale] || {},
          providerVersion,
          translate: research ? (texts, options) => translate(texts, { ...options, academic: true }) : translate,
          checkpoint: async (segments) => {
            catalog.documents[key][locale] = { ...previous, segments }
            await writeJSON(catalogPath, catalog)
          }
        })
        // Check publication visibility and revision once more before promoting a complete version.
        const [latest] = await client[values.kind](false, entry.slug)
        if (!latest || latest.sys.publishedAt !== entry.sys.publishedAt ||
            (research && (latest.sys.manual[locale] || sourceHash(latest) !== sourceHash(document))))
          throw new Error('Source changed during translation; previous published translation retained')
        if (result.published) result.published.document = stripMediaURLs(result.published.document)
        catalog.documents[key][locale] = result
        await writeJSON(catalogPath, catalog)
        jobs[jobKey] = {
          ...jobs[jobKey],
          state: result.status,
          finishedAt: new Date().toISOString(),
          error: null,
          ...(result.status === 'needs-review' && { reviewedAtSnapshot: previous?.reviewedAt || null })
        }
        if (result.status === 'needs-review') failed = true
        console.log(`${jobKey}: ${result.status}${result.reused ? ' (unchanged)' : ''}`)
      } catch (error) {
        failed = true
        // Only bounded, known error classes; raw provider errors and HTTP bodies never enter artifacts.
        const message =
          /^(Translation API HTTP \d+|Invalid translation shape or empty text|Translation changed protected code or link|Source changed during translation; previous published translation retained|Translation response was incomplete|Translation response was not valid JSON|Translation segment request budget exhausted|Translation network request failed)$/.test(
            error?.message
          )
            ? error.message
            : 'Translation failed; check provider configuration, network, or response format'
        const failureCode = error instanceof TranslationOutputError
          ? error.code : LEGACY_OUTPUT_ERRORS.has(message) ? 'shape' : 'unknown'
        const segment = safeSegment(error?.segmentKey)
        const retryBlocked = OUTPUT_FAILURES.has(failureCode) ||
          jobs[jobKey].revisionAttempts >= MAX_REVISION_ATTEMPTS
        jobs[jobKey] = {
          ...jobs[jobKey],
          state: 'failed',
          finishedAt: new Date().toISOString(),
          error: message,
          failureCode,
          retryBlocked,
          ...(segment && { failedSegment: segment }),
          ...(Number.isSafeInteger(error?.expectedSlots) && { expectedSlots: error.expectedSlots }),
          ...(Number.isSafeInteger(error?.slot) && { failedSlot: error.slot }),
          errors: [...errors, { at: new Date().toISOString(), message, ...(segment && { segment }) }].slice(-20)
        }
        console.error(`${jobKey}: ${message}${segment ? ` (${segment})` : ''}`)
      }
      await writeJSON(jobsPath, jobs)
    }
    if (
      values.kind === 'posts' &&
      !verification.bilingualArticleVerified &&
      ['en', 'ja'].every((locale) => catalog.documents[key][locale]?.published?.sourceHash === sourceHash(document))
    ) {
      Object.assign(verification, {
        bilingualArticleVerified: true,
        key,
        sourceHash: sourceHash(document),
        verifiedAt: new Date().toISOString()
      })
      await writeJSON(verificationPath, verification)
    }
  }
  return !failed
}
