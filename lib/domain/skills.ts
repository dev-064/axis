export function normalizeSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80)
}

export type ImportRow = {
  topic_slug: string
  domain: 'hld' | 'linux' | 'ai_agents'
  tier: number
  estimated_minutes: number
  title: string
  implementation_goal: string
  reference_url?: string | null
}

export type ParsedRow = { row: ImportRow | null; raw: unknown; reason?: string; slug: string }

export function extractJsonArray(text: string): unknown[] {
  let source = text.trim()
  source = source.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim()
  const start = source.indexOf('[')
  if (start < 0) throw new Error('No JSON array found in the response.')
  let depth = 0
  let end = -1
  let inString = false
  let escape = false
  for (let i = start; i < source.length; i += 1) {
    const ch = source[i]!
    if (escape) { escape = false; continue }
    if (ch === '\\') { escape = true; continue }
    if (ch === '"') { inString = !inString; continue }
    if (inString) continue
    if (ch === '[') depth += 1
    if (ch === ']') { depth -= 1; if (depth === 0) { end = i; break } }
  }
  if (end < 0) throw new Error('The JSON array is not closed.')
  const parsed = JSON.parse(source.slice(start, end + 1))
  if (!Array.isArray(parsed)) throw new Error('The response is not an array.')
  return parsed
}

export function parseSkillRows(text: string, domain: ImportRow['domain']): ParsedRow[] {
  const raw = extractJsonArray(text)
  return raw.slice(0, 200).map((item) => {
    if (!item || typeof item !== 'object') return { row: null, raw: item, reason: 'Not an object', slug: '' }
    const r = item as Record<string, unknown>
    const slug = normalizeSlug(String(r.topic_slug ?? r.slug ?? r.title ?? ''))
    if (!slug) return { row: null, raw: item, reason: 'Missing topic_slug', slug }
    const tier = Number(r.tier)
    const minutes = Number(r.estimated_minutes)
    const title = String(r.title ?? '').trim()
    const goal = String(r.implementation_goal ?? r.goal ?? '').trim()
    if (!title) return { row: null, raw: item, reason: 'Missing title', slug }
    if (!goal) return { row: null, raw: item, reason: 'Missing implementation_goal', slug }
    if (![1, 2, 3].includes(tier)) return { row: null, raw: item, reason: 'tier must be 1, 2, or 3', slug }
    if (!Number.isFinite(minutes) || minutes < 15 || minutes > 180) return { row: null, raw: item, reason: 'estimated_minutes must be 15–180', slug }
    return {
      row: {
        topic_slug: slug, domain, tier, estimated_minutes: Math.round(minutes), title,
        implementation_goal: goal, reference_url: r.reference_url ? String(r.reference_url) : null,
      },
      raw: item, slug,
    }
  })
}

export function buildRefillPrompt(domain: string, tasks: { topic_slug: string; title: string; go_deeper_tag?: string | null }[], tierCeiling = 3, minutes = 90): string {
  const negatives = tasks.map((t) => `- ${t.topic_slug} — ${t.title}`).join('\n') || '- none'
  const deeper = tasks.filter((t) => t.go_deeper_tag).slice(0, 5).map((t) => `- ${t.go_deeper_tag}`).join('\n') || '- none'
  return `You are refilling a personal engineering practice queue.

DOMAIN: ${domain}
TIER CEILING: ${tierCeiling}
TARGET MINUTES PER TASK: ${minutes}

DO NOT PROPOSE ANY OF THESE (they already exist):
${negatives}

LAST GO-DEEPER NOTES:
${deeper}

Return ONLY a JSON array. No prose, no Markdown, no code fence. Each item has exactly these keys:
{"topic_slug":"lowercase-hyphen-slug","tier":1,"estimated_minutes":90,"title":"short title","implementation_goal":"exact local build requirement","reference_url":null}

Rules:
- 8 to 12 items.
- Each is buildable locally in one sitting, with a concrete artifact.
- tier is 1 (fundamentals) to 3 (systems).
- estimated_minutes between 15 and 180.
- topic_slug must be unique against the list above.
- No two items may share the same slug or meaning.`
}
