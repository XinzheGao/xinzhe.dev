import { hash, materialize, segmentsOf, sourceHash, validateTexts } from './core.mjs'
import { stripMediaURLs } from './store.mjs'

// A one-time, model-free import. Never overwrite a published or locked translation.
export function completeReviewed({ document, record, job, patch, policy, now }) {
  const revision = sourceHash(document)
  if (!record || record.published || record.locked || record.status === 'needs-review' ||
      job?.state !== 'failed' || job.sourceHash !== revision || patch.sourceHash !== revision)
    throw Error('Source or translation state changed')
  const segments = {}
  const remaining = new Set(Object.keys(patch.segments))
  for (const { key, texts, paths } of segmentsOf(document)) {
    const fingerprint = hash([policy, texts, paths])
    const old = record.segments[key]
    if (old) {
      if (old.hash !== fingerprint) throw Error('Stale checkpoint ' + key)
      validateTexts(old.texts, texts)
      segments[key] = old
      continue
    }
    const review = patch.segments[key]
    if (!review || review.sourceDigest !== hash(texts)) throw Error('Review mismatch ' + key)
    validateTexts(review.texts, texts)
    segments[key] = { hash: fingerprint, texts: review.texts, locked: true }
    remaining.delete(key)
  }
  if (remaining.size || Object.keys(record.segments).some(key => !segments[key])) throw Error('Unmatched segments')
  return {
    ...record, status: 'succeeded', segments,
    published: { sourceHash: revision, policy, generatedAt: now, document: stripMediaURLs(materialize(document, segments)) }
  }
}
