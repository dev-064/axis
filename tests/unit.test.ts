import { describe, expect, it } from 'vitest'
import { addDays, dayOfWeek, localDateOf, weekStartOf } from '@/lib/domain/dates'
import { computePace } from '@/lib/domain/pace'
import { e1rmOf, epley, riegel } from '@/lib/domain/e1rm'
import { normalizeSlug, parseSkillRows, extractJsonArray, buildRefillPrompt, stageOf } from '@/lib/domain/skills'
import { parseAmount, parseLocalDate, rowHash } from '@/lib/domain/row-hash'
import { parseGoalInput, formatGoalValue } from '@/lib/domain/goals'
import { liftKeyForName } from '@/lib/domain/lifts'
import { summarizeSpend } from '@/lib/domain/spend'

describe('IST dates', () => {
  it('buckets instants at the IST boundary', () => {
    expect(localDateOf('2026-08-20T23:30:00Z')).toBe('2026-08-21')
    expect(localDateOf('2026-08-21T00:30:00Z')).toBe('2026-08-21')
    expect(localDateOf('2026-08-20T05:00:00Z')).toBe('2026-08-20')
    expect(localDateOf('2026-08-20T18:29:59Z')).toBe('2026-08-20')
    expect(localDateOf('2026-08-20T18:30:00Z')).toBe('2026-08-21')
  })
  it('finds Monday week boundaries', () => {
    expect(weekStartOf('2026-12-28')).toBe('2026-12-28')
    expect(weekStartOf('2027-01-03')).toBe('2026-12-28')
    expect(dayOfWeek('2026-12-28')).toBe(1)
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })
})

describe('pace', () => {
  it('handles floor, ceiling and threshold', () => {
    const floor = computePace({ mode: 'floor', value: 70, target: 100, periodStart: '2026-12-01', periodEnd: '2026-12-31', now: '2026-12-15' })
    expect(floor.pct).toBeCloseTo(0.7)
    expect(floor.state).toBe('ahead')
    const ceiling = computePace({ mode: 'ceiling', value: 120, target: 100 })
    expect(ceiling.state).toBe('over')
    const threshold = computePace({ mode: 'threshold', value: 3600, target: 3300 })
    expect(threshold.pct).toBeCloseTo(3300 / 3600)
  })
  it('has an empty state without a denominator', () => {
    expect(computePace({ mode: 'floor', value: 10, target: null }).state).toBe('empty')
    expect(computePace({ mode: 'floor', value: null, target: 10 }).state).toBe('empty')
  })
})

describe('e1RM and Riegel', () => {
  it('uses Epley and caps reps', () => {
    expect(epley(100, 4)).toBeCloseTo(113.333, 2)
    expect(e1rmOf({ weight: '100', reps: '4', is_completed: true })).toBe(113.33)
    expect(e1rmOf({ weight: '100', reps: '13', is_completed: true })).toBeNull()
    expect(e1rmOf({ weight: '', reps: '4', is_completed: true })).toBeNull()
  })
  it('extrapolates a 10K', () => {
    expect(Math.round(riegel(1500, 5, 10))).toBe(3127)
  })
  it('computes e1RM from logged Lyfta sets even when the export says incomplete', () => {
    expect(e1rmOf({ weight: '60', reps: '6', is_completed: false })).toBe(72)
    expect(e1rmOf({ weight: '0', reps: '10', is_completed: false })).toBeNull()
  })
  it('maps barbell lift names without stealing variations', () => {
    expect(liftKeyForName('Bench Press')).toBe('bench')
    expect(liftKeyForName('Incline Bench Press')).toBeNull()
    expect(liftKeyForName('Full Squat')).toBe('squat')
    expect(liftKeyForName('Front Squat')).toBeNull()
    expect(liftKeyForName('Romanian Deadlift')).toBe('deadlift')
  })
})

describe('2027 goals', () => {
  it('parses clock and numeric targets', () => {
    expect(parseGoalInput('seconds', '45:00')).toBe(2700)
    expect(parseGoalInput('seconds', '1:45:00')).toBe(6300)
    expect(parseGoalInput('inr', '₹1,50,000')).toBe(150000)
    expect(parseGoalInput('kg', '')).toBeNull()
    expect(parseGoalInput('kg', 'nope')).toBe('invalid')
  })
  it('formats targets for display', () => {
    expect(formatGoalValue('seconds', 6300)).toBe('1:45:00')
    expect(formatGoalValue('inr', 60000)).toContain('60,000')
    expect(formatGoalValue('kg', 140)).toBe('140.0 kg')
  })
})

describe('slugs and imports', () => {
  it('normalizes slugs', () => {
    expect(normalizeSlug('  React Hooks 101! ')).toBe('react-hooks-101')
  })
  it('extracts an array from a fenced response', () => {
    const parsed = extractJsonArray('Sure:\n```json\n[{"title":"x"}]\n```')
    expect(parsed).toHaveLength(1)
  })
  it('rejects invalid rows with a reason', () => {
    const rows = parseSkillRows('[{"title":"Good","implementation_goal":"Build it","tier":1,"estimated_minutes":90,"topic_slug":"Good","reference_url":"https://man7.org/linux/man-pages/man2/epoll.2.html"}]', 'linux')
    expect(rows[0]?.row?.topic_slug).toBe('good')
    const rejected = parseSkillRows('[{"title":"No goal","tier":1,"estimated_minutes":90}]', 'hld')
    expect(rejected[0]?.row).toBeNull()
    expect(rejected[0]?.reason).toContain('implementation_goal')
    const tooLong = parseSkillRows('[{"title":"Weekend project","implementation_goal":"Build a RAG system","tier":1,"estimated_minutes":180,"topic_slug":"rag","reference_url":"https://arxiv.org/abs/2005.11401"}]', 'ai_agents')
    expect(tooLong[0]?.row).toBeNull()
    expect(tooLong[0]?.reason).toContain('30–90')
  })
  it('refuses a row without a reference link', () => {
    const nullUrl = parseSkillRows('[{"title":"No source","implementation_goal":"Build it","tier":1,"estimated_minutes":60,"topic_slug":"no-source","reference_url":null}]', 'hld')
    expect(nullUrl[0]?.row).toBeNull()
    expect(nullUrl[0]?.reason).toContain('reference_url')
    const missing = parseSkillRows('[{"title":"No source","implementation_goal":"Build it","tier":1,"estimated_minutes":60,"topic_slug":"no-source"}]', 'hld')
    expect(missing[0]?.reason).toContain('reference_url')
    const relative = parseSkillRows('[{"title":"Bad","implementation_goal":"Build it","tier":1,"estimated_minutes":60,"topic_slug":"bad","reference_url":"/docs/page"}]', 'hld')
    expect(relative[0]?.reason).toContain('http')
  })
  it('flags a reference on an unvetted host but keeps the row', () => {
    const rows = parseSkillRows('[{"title":"Blog read","implementation_goal":"Build it","tier":1,"estimated_minutes":60,"topic_slug":"blog-read","reference_url":"https://someblog.dev/posts/backpressure"}]', 'hld')
    expect(rows[0]?.row?.reference_url).toBe('https://someblog.dev/posts/backpressure')
    expect(rows[0]?.warning).toContain('someblog.dev')
  })
  it('builds a one-sitting refill prompt with hard negatives', () => {
    const prompt = buildRefillPrompt('hld', [{ topic_slug: 'rate-limits', title: 'Rate limits' }])
    expect(prompt).toContain('ONE-SITTING LIMIT: 45–90 minutes')
    expect(prompt).toContain('build a RAG system')
    expect(prompt).toContain('rate-limits')
  })
  it('writes a decomposition brief for HLD, not a syllabus', () => {
    const done = Array.from({ length: 16 }, (_, i) => ({ topic_slug: `t${i}`, title: `T${i}`, domain: 'hld', status: 'completed' }))
    const prompt = buildRefillPrompt('hld', done)
    expect(prompt).toContain('THE DESIGN PROBLEM: Design Uber dispatch')
    expect(prompt).toContain('COMPONENTS (fixed')
    expect(prompt).toContain('geospatial index')
    expect(prompt).toContain('design-3-')
    expect(prompt).toContain('Do not explain what a load balancer is')
    expect(prompt).not.toContain('CURRENT MILESTONE')
    expect(prompt).not.toContain('CURRENT RUNG')
  })
  it('writes a goal-and-milestones brief for Linux, assuming nothing', () => {
    const prompt = buildRefillPrompt('linux', [])
    expect(prompt).toContain('THE GOAL: A container runtime you wrote yourself')
    expect(prompt).toContain('CURRENT MILESTONE 1: Processes from the ground up')
    expect(prompt).toContain('Assume zero prior knowledge')
    expect(prompt).toContain('fork and waitpid')
    expect(prompt).toContain('linux-1-')
    expect(prompt).not.toContain('THE DESIGN PROBLEM')
  })
  it('writes a from-zero ladder brief for agentic systems', () => {
    const prompt = buildRefillPrompt('ai_agents', [])
    expect(prompt).toContain('CURRENT RUNG 1: What a language model actually does')
    expect(prompt).toContain('LADDER:')
    expect(prompt).toContain('byte-pair tokenizer')
    expect(prompt).toContain('agent-1-')
    expect(prompt).not.toContain('COMPONENTS (fixed')
  })
  it('never lets one track borrow another track material', () => {
    const hld = buildRefillPrompt('hld', [])
    const linux = buildRefillPrompt('linux', [])
    const agents = buildRefillPrompt('ai_agents', [])
    expect(hld).not.toContain('container runtime')
    expect(hld).not.toContain('tokenizer')
    expect(linux).not.toContain('Design WhatsApp')
    expect(linux).not.toContain('cosine')
    expect(agents).not.toContain('Design WhatsApp')
    expect(agents).not.toContain('cgroups')
  })
  it('always demands a reference_url and never shows a null example', () => {
    for (const d of ['hld', 'linux', 'ai_agents'] as const) {
      const prompt = buildRefillPrompt(d, [])
      expect(prompt).toContain('REFERENCE_URL — REQUIRED')
      expect(prompt).toContain('Never invent a path')
      expect(prompt).not.toContain('"reference_url":null')
    }
  })
  it('advances stage per track and caps at the last stage', () => {
    const mk = (n: number, domain: string) => Array.from({ length: n }, (_, i) => ({ topic_slug: `x${i}`, title: `X${i}`, domain, status: 'completed' }))
    expect(stageOf(mk(7, 'linux'), 'linux')).toBe(1)
    expect(stageOf(mk(8, 'linux'), 'linux')).toBe(2)
    expect(stageOf(mk(200, 'linux'), 'linux')).toBe(8)
    expect(stageOf(mk(200, 'linux'), 'hld')).toBe(1)
  })
})

describe('finman spends', () => {
  it('sums the IST month and merges categories across users', () => {
    const rows = [
      { month: '2027-01', category: 'FOOD', spent: '1200.50' },
      { month: '2027-01', category: 'FOOD', spent: 799.5 },
      { month: '2027-01', category: 'TRANSPORT', spent: 340 },
      { month: '2027-01', category: 'FOOD', spent: null },
      { month: '2026-12', category: 'FOOD', spent: 5000 },
    ]
    const out = summarizeSpend(rows, '2027-01')
    expect(out.total).toBe(2340)
    expect(out.categories).toEqual([
      { category: 'FOOD', amount: 2000 },
      { category: 'TRANSPORT', amount: 340 },
    ])
  })
  it('labels blank categories and tolerates an empty table', () => {
    expect(summarizeSpend([{ month: '2027-01', category: '  ', spent: 10 }], '2027-01')).toEqual({
      total: 10,
      categories: [{ category: 'Uncategorised', amount: 10 }],
    })
    expect(summarizeSpend([], '2027-01')).toEqual({ total: 0, categories: [] })
  })
})

describe('CSV rows', () => {
  it('parses Indian amounts and dates', () => {
    expect(parseAmount('₹1,50,000.00')).toBe(150000)
    expect(parseAmount('(800)')).toBe(-800)
    expect(parseLocalDate('28/12/2026')).toBe('2026-12-28')
    expect(parseLocalDate('2026-12-28')).toBe('2026-12-28')
  })
  it('keeps identical rows while staying stable on re-import', () => {
    const a = rowHash('2026-12-28', -50, 'account', 'Chai', 0)
    const b = rowHash('2026-12-28', -50, 'account', 'Chai', 1)
    expect(a).not.toBe(b)
    expect(rowHash('2026-12-28', -50, 'account', ' chai ', 0)).toBe(a)
  })
})
