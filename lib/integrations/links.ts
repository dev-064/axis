export type LinkStatus = 'ok' | 'dead' | 'blocked' | 'unknown'

/**
 * Best-effort reachability probe for a reference link. Never throws and never
 * makes a row invalid: a site may block HEAD/Range probes or rate-limit us, so
 * anything ambiguous is reported as 'blocked' or 'unknown' rather than 'dead'.
 */
export async function probeLink(url: string, timeoutMs = 4000): Promise<LinkStatus> {
  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      headers: { range: 'bytes=0-2048', 'user-agent': 'AxisLinkCheck/1.0 (+personal dashboard)' },
      signal: AbortSignal.timeout(timeoutMs),
      cache: 'no-store',
    })
    try { await res.body?.cancel() } catch { /* body already drained */ }
    if (res.status < 400) return 'ok'
    if ([401, 403, 405, 429].includes(res.status)) return 'blocked'
    return 'dead'
  } catch {
    return 'unknown'
  }
}

export async function probeLinks(urls: string[], concurrency = 6): Promise<Map<string, LinkStatus>> {
  const unique = [...new Set(urls.filter(Boolean))]
  const out = new Map<string, LinkStatus>()
  let cursor = 0
  async function worker() {
    while (cursor < unique.length) {
      const url = unique[cursor++]!
      out.set(url, await probeLink(url))
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, unique.length) }, worker))
  return out
}
