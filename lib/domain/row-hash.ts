import { createHash } from 'node:crypto'

export function normalizeDescription(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
}

export function rowHash(localDate: string, amount: number, accountId: string, description: string, occurrence: number): string {
  return createHash('sha256')
    .update(`${localDate}|${amount.toFixed(2)}|${accountId}|${normalizeDescription(description)}|${occurrence}`)
    .digest('hex')
}

export function parseAmount(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value !== 'string') return null
  let s = value.trim().replace(/[₹,\s]/g, '')
  if (!s) return null
  let negative = false
  if (/^\(.*\)$/.test(s)) { negative = true; s = s.slice(1, -1) }
  if (s.startsWith('+')) s = s.slice(1)
  if (s.startsWith('-')) { negative = !negative; s = s.slice(1) }
  const n = Number(s)
  if (!Number.isFinite(n)) return null
  return negative ? -n : n
}

export function parseLocalDate(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const s = value.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  const m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/)
  if (!m) return null
  const day = Number(m[1]); const month = Number(m[2]); let year = Number(m[3])
  if (year < 100) year += 2000
  const d = new Date(Date.UTC(year, month - 1, day))
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null
  return d.toISOString().slice(0, 10)
}
