/**
 * Finman (the Android daily-spend app) writes `finman_transactions`; Axis only reads it.
 * `finman_monthly_spend` rolls those rows up per IST month and category in Postgres, so the
 * dashboard never pages through a ledger (and never trips PostgREST's 1000-row cap).
 */
export type SpendRow = {
  month: string
  category: string | null
  spent: number | string | null
}

export type SpendBreakdown = {
  total: number
  categories: { category: string; amount: number }[]
}

export function summarizeSpend(rows: SpendRow[], month: string): SpendBreakdown {
  const byCategory = new Map<string, number>()
  let total = 0
  for (const row of rows) {
    if (row.month !== month) continue
    const amount = Number(row.spent ?? 0)
    if (!Number.isFinite(amount) || amount <= 0) continue
    total += amount
    const key = row.category?.trim() || 'Uncategorised'
    byCategory.set(key, (byCategory.get(key) ?? 0) + amount)
  }
  return {
    total,
    categories: [...byCategory]
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount),
  }
}
