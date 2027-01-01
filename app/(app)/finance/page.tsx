import Link from 'next/link'
import { ArrowDownRight, ArrowUpRight, CircleAlert, FileUp, Plus } from 'lucide-react'
import { getFinance, getFinanceCategories } from '@/lib/data'
import { todayLocal } from '@/lib/domain/dates'
import { dateLabel, money, pct } from '@/lib/format'
import { BalanceButton, HoldingForm } from '@/components/finance-forms'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Finance' }

const classes: { key: string; label: string }[] = [
  { key: 'equity_mf', label: 'Equity & MF' }, { key: 'fixed_income', label: 'Fixed income & FD' },
  { key: 'gold', label: 'Gold' }, { key: 'liquid', label: 'Liquid & cash' },
]

export default async function FinancePage() {
  const today = todayLocal()
  const [accounts, categories] = await Promise.all([getFinance(today), getFinanceCategories(today)])
  const holdings = accounts.flatMap((a) => a.holdings.map((h) => ({ ...h, account: a.name })))
  const total = holdings.reduce((sum, h) => sum + Number(h.value), 0)
  const monthLabel = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(new Date(`${today}T12:00:00Z`))
  const maxCategory = categories[0]?.amount ?? 0
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">Money · {monthLabel}</div>
          <h1 className="page-title" style={{ marginTop: 4 }}>Finance</h1>
        </div>
        <Link className="btn btn-primary" href="/finance/import"><FileUp size={15} aria-hidden /> Import CSV</Link>
      </header>

      <div className="ledger-rail">
        {accounts.map((a) => {
          const held = a.holdings.reduce((sum, h) => sum + Number(h.value), 0)
          const invested = a.kind === 'investments'
          const holdingAsOf = a.holdings.reduce<string | null>((latest, h) => (h.as_of_date && (!latest || h.as_of_date > latest) ? h.as_of_date : latest), null)
          return (
            <section key={a.id} className="ledger-cell">
              <div className="row-between">
                <span className="metric-label">{a.name}</span>
                {a.drift ? <span className="tag danger"><CircleAlert size={11} aria-hidden /> Drift {money(Math.abs(a.drift))}</span> : null}
              </div>

              {invested ? (
                <>
                  <div className="metric-l" style={{ marginTop: 10 }}>{money(held)}</div>
                  <div className="row small muted" style={{ marginTop: 4 }}>
                    <span>{a.holdings.length} {a.holdings.length === 1 ? 'holding' : 'holdings'} · total of every line below{holdingAsOf ? ` · ${dateLabel(holdingAsOf)}` : ''}</span>
                  </div>
                  <div className="small muted" style={{ marginTop: 8 }}>The card is the sum of your holdings. It has no ledger of its own.</div>
                </>
              ) : (
                <>
                  <div className="metric-l" style={{ marginTop: 10 }}>{a.balance === null ? 'No balance' : money(a.balance)}</div>
                  <div className="row small muted" style={{ marginTop: 4 }}>
                    <span>{a.asOf ? `recorded ${dateLabel(a.asOf)}` : 'never recorded'}</span>
                    {a.delta !== null ? <span className={a.delta >= 0 ? 'tag success' : 'tag danger'}>{a.delta >= 0 ? <ArrowUpRight size={11} aria-hidden /> : <ArrowDownRight size={11} aria-hidden />}{money(Math.abs(a.delta))}</span> : null}
                  </div>
                  <div className="small muted" style={{ marginTop: 8 }}>
                    {a.txCount > 0
                      ? `started at ${money(a.opening_balance)}, ${a.txCount} imported ${a.txCount === 1 ? 'transaction' : 'transactions'} moved it ${money(a.txSum)} → ${money(Number(a.opening_balance) + a.txSum)} expected`
                      : 'no imported transactions yet, so the recorded balance is all there is'}
                  </div>
                </>
              )}

              <div className="row" style={{ marginTop: 12 }}><BalanceButton account={a} /></div>
              {a.drift ? <p className="small" style={{ color: 'var(--danger)', marginTop: 8 }}>Import is behind: expected {money(Number(a.opening_balance) + a.txSum)}, recorded {money(a.balance ?? 0)}. Re-import or correct the opening balance.</p> : null}
            </section>
          )
        })}
      </div>

      <section>
        <div className="section-head"><h2 className="section-title">Investments</h2><span className="small muted">{money(total)} total</span></div>
        {holdings.length === 0 ? (
          <div className="empty" style={{ marginTop: 12 }}><div className="empty-title">No holdings yet.</div><p>Add each fund, FD, gold or cash line. Allocation is computed, never stored.</p><HoldingForm accountId={accounts.find((a) => a.kind === 'investments')?.id ?? accounts[0]?.id ?? ''} /></div>
        ) : (
          <>
            <div style={{ display: 'flex', height: 8, gap: 2, marginTop: 14, borderRadius: 2, overflow: 'hidden' }}>
              {classes.map((c, i) => {
                const value = holdings.filter((h) => h.asset_class === c.key).reduce((s, h) => s + Number(h.value), 0)
                const share = total ? (value / total) * 100 : 0
                if (!share) return null
                return <div key={c.key} title={`${c.label} ${share.toFixed(1)}%`} style={{ width: `${share}%`, background: i === 0 ? 'var(--accent)' : `color-mix(in oklab, var(--accent) ${Math.max(18, 100 - i * 24)}%, var(--raised))` }} />
              })}
            </div>
            <div className="legend" style={{ marginTop: 8 }}>{classes.map((c) => { const value = holdings.filter((h) => h.asset_class === c.key).reduce((s, h) => s + Number(h.value), 0); return <span key={c.key}><i style={{ background: 'var(--accent)' }} />{c.label} · {money(value)} · {pct(total ? (value / total) * 100 : 0)}</span> })}</div>
            <div className="table-wrap" style={{ marginTop: 14 }}>
              <table className="table">
                <thead><tr><th>Holding</th><th>Class</th><th className="right">Value</th><th className="right">Share</th><th>Updated</th><th /></tr></thead>
                <tbody>{holdings.sort((a, b) => Number(b.value) - Number(a.value)).map((h) => (
                  <tr key={h.id}><td>{h.name}<div className="small muted">{h.account}</div></td><td>{classes.find((c) => c.key === h.asset_class)?.label ?? h.asset_class}</td><td className="right mono">{money(Number(h.value))}</td><td className="right mono">{pct(total ? (Number(h.value) / total) * 100 : 0)}</td><td className="small muted">{dateLabel(h.as_of_date)}</td><td><HoldingForm accountId={h.account_id} holding={{ id: h.id, name: h.name, asset_class: h.asset_class, value: Number(h.value), units: h.units }} /></td></tr>
                ))}</tbody>
              </table>
            </div>
            <div style={{ marginTop: 12 }}><HoldingForm accountId={accounts.find((a) => a.kind === 'investments')?.id ?? accounts[0]?.id ?? ''} /></div>
          </>
        )}
      </section>

      <section>
        <div className="section-head"><h2 className="section-title">Spend by category · {monthLabel}</h2><span className="small muted">{categories.reduce((s, c) => s + c.amount, 0) ? money(categories.reduce((s, c) => s + c.amount, 0)) : '—'}</span></div>
        {categories.length === 0 ? <div className="empty" style={{ marginTop: 12 }}><div className="empty-title">No spends logged yet.</div><p>The daily-spend app writes its ledger straight to Supabase; this breakdown follows it. CSV import still backfills old months and keeps account balances reconciled.</p></div> : (
          <div className="grid-2" style={{ marginTop: 14 }}>
            <div className="stack" style={{ gap: 10 }}>
              {categories.slice(0, 5).map((c) => <div key={c.category} className="stack" style={{ gap: 4 }}><div className="row-between small"><span>{c.category}</span><span className="mono">{money(c.amount)}</span></div><div className="bar"><div className="bar-fill" style={{ width: `${maxCategory ? (c.amount / maxCategory) * 100 : 0}%` }} /></div></div>)}
            </div>
            <div className="table-wrap">
              <table className="table"><thead><tr><th>Category</th><th className="right">Amount</th></tr></thead><tbody>{categories.slice(0, 10).map((c) => <tr key={c.category}><td>{c.category}</td><td className="right mono">{money(c.amount)}</td></tr>)}</tbody></table>
            </div>
          </div>
        )}
      </section>

      <div className="row wrap">
        <Link className="btn btn-secondary" href="/finance/import"><Plus size={15} aria-hidden /> Import another CSV</Link>
        <span className="small muted">Re-importing the same file inserts zero rows.</span>
      </div>
    </div>
  )
}
