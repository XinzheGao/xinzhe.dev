// Callers must decide whether the request is safe to replay.
export async function withRetry(request, {
  attempts = 3, timeout = 10000, maxWait = 10000, label = 'Upstream',
  pause = ms => new Promise(resolve => setTimeout(resolve, ms))
} = {}) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    let wait = 300 * 2 ** (attempt - 1)
    let response
    try {
      response = await request(AbortSignal.timeout(timeout))
      if (response.ok) return await response.json()
    } catch (error) {
      if (attempt === attempts || !(error instanceof TypeError ||
        ['AbortError', 'TimeoutError'].includes(error?.name))) throw error
    }
    if (response && !response.ok) {
      const status = response.status
      const header = response.headers?.get('retry-after')
      if (header) {
        const ms = /^\d+$/.test(header) ? Number(header) * 1000 : Date.parse(header) - Date.now()
        if (Number.isFinite(ms)) wait = Math.max(wait, ms)
      }
      await response.body?.cancel().catch(() => {})
      if (attempt === attempts || !(status === 429 || status >= 500) || wait > maxWait)
        throw new Error(`${label} HTTP ${status}`)
    }
    await pause(wait)
  }
}
