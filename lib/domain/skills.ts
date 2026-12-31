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
    if (!Number.isFinite(minutes) || minutes < 30 || minutes > 90) return { row: null, raw: item, reason: 'estimated_minutes must be 30–90 for one sitting', slug }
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
  const lens = domain === 'linux'
    ? `LINUX LENS: one kernel/userland mechanism per task. Examples of the right size: "write a 50-line C program that mmap-reads a file and prints getrusage page faults", "implement a fixed-size slab allocator with a free list and 10 tests", "trace and explain one epoll edge-triggered loop", "write a pipe-based producer/consumer with backpressure".`
    : domain === 'ai_agents'
      ? `AI AGENTS LENS: one primitive per task, never an end-to-end product. Examples of the right size: "implement a byte-pair tokenizer for 200 lines of text", "build cosine top-k retrieval over 50 hardcoded documents", "write a tool router with 3 tools and a schema validator", "implement exponential backoff with jitter and a fake clock", "build a tiny eval harness for 10 labelled examples".`
      : `HLD LENS: one primitive or failure mode per task. Examples of the right size: "implement a fixed-window rate limiter middleware with 12 tests", "build a consistent-hashing ring with 100 virtual nodes and measure distribution", "add a write-ahead log for one append-only store", "implement an LRU cache with a size limit and eviction test", "simulate at-least-once delivery and a dedupe table".`

  return `You are filling a personal engineering practice queue.

DOMAIN: ${domain}
TIER CEILING: ${tierCeiling}
ONE-SITTING LIMIT: 45–90 minutes. Never more than 90.
TARGET MINUTES: ${minutes}

${lens}

WHAT ONE TASK IS
- One concept, one local artifact, one measurable result. A person starts and finishes it in a single sitting.
- The implementation_goal must name the exact thing to build or run and 3–6 checks that prove it works.
- If the idea would take a weekend, split it into 3–6 progressively harder tasks.

HARD NEGATIVES — never propose these umbrella projects:
- "build a RAG system", "build a tiny URL shortener", "clone Twitter", "build a full chat app"
- any task that needs a framework, a database server, cloud credentials, or more than one new tool
- anything estimated over 90 minutes

EXISTING TASKS — do not duplicate these slugs, titles, or meanings:
${negatives}

LAST GO-DEEPER NOTES — use these to choose the next small step:
${deeper}

Output rules:
- Return ONLY a JSON array. No prose, no Markdown, no code fence.
- 8 to 10 items.
- Each object has exactly these keys: {"topic_slug":"lowercase-hyphen-slug","tier":1,"estimated_minutes":60,"title":"short title","implementation_goal":"exact build + acceptance checks","reference_url":null}
- tier: 1 fundamentals, 2 combination, 3 systems/debugging. Stay at or below the ceiling.
- estimated_minutes: integer 30–90.
- implementation_goal: two or three sentences maximum, concrete enough that a stranger could verify it.
- topic_slug: unique against the list above and unique within the batch.
- Prefer a small primitive over a product. A queue of finished 60-minute builds beats a queue of abandoned projects.`
}
