'use client'

import { useMemo, useState } from 'react'
import Papa from 'papaparse'
import { ArrowRight, Check, FileUp, Upload } from 'lucide-react'
import { commitFinanceImport, previewFinanceImport, type ActionResult } from '@/app/actions'

type Row = Record<string, string>
type Preview = { counts: { new: number; duplicate: number; invalid: number }; rows: { date: string; amount: number | null; description: string; category: string; status: string; reason?: string }[] }

const guess = (headers: string[], patterns: RegExp[]) => headers.find((h) => patterns.some((p) => p.test(h))) ?? ''

export function ImportWizard({ accounts }: { accounts: { id: string; name: string }[] }) {
  const [step, setStep] = useState(1)
  const [filename, setFilename] = useState('')
  const [headers, setHeaders] = useState<string[]>([])
  const [rows, setRows] = useState<Row[]>([])
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '')
  const [map, setMap] = useState({ date: '', amount: '', description: '', category: '' })
  const [profile, setProfile] = useState('default')
  const [preview, setPreview] = useState<Preview | null>(null)
  const [result, setResult] = useState<ActionResult<{ inserted: number; duplicates: number }> | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const mapped = useMemo(() => rows.map((r) => ({
    date: r[map.date] ?? '', amount: r[map.amount] ?? '', description: map.description ? r[map.description] ?? '' : '', category: map.category ? r[map.category] ?? '' : '',
  })), [rows, map])

  async function file(input: File | null) {
    if (!input) return
    setError(''); setFilename(input.name)
    const text = await input.text()
    const parsed = Papa.parse<Row>(text, { header: true, skipEmptyLines: true })
    const clean = parsed.data.filter((r) => Object.values(r).some((v) => String(v ?? '').trim()))
    if (!clean.length) { setError('No rows found in that file.'); return }
    if (clean.length > 5000) { setError('That file has more than 5,000 rows. Split it first.'); return }
    const cols = parsed.meta.fields ?? Object.keys(clean[0] ?? {})
    setHeaders(cols); setRows(clean)
    setMap({
      date: guess(cols, [/date/i, /txn.*date/i, /value.*date/i]),
      amount: guess(cols, [/amount/i, /debit/i, /credit/i, /value/i]),
      description: guess(cols, [/description/i, /narration/i, /particular/i, /merchant/i, /remark/i]),
      category: guess(cols, [/category/i, /type/i]),
    })
    setStep(2)
  }

  async function runPreview() {
    setBusy(true); setError('')
    const res = await previewFinanceImport(accountId, mapped)
    setBusy(false)
    if (!res.ok) { setError(res.message); return }
    setPreview(res.data ?? null); setStep(3)
  }

  async function commit() {
    setBusy(true); setError('')
    const res = await commitFinanceImport(accountId, profile, filename, map, mapped)
    setBusy(false); setResult(res)
    if (!res.ok) setError(res.message); else setStep(4)
  }

  return (
    <div className="card">
      <div className="row wrap" style={{ marginBottom: 16 }}>
        {[1, 2, 3, 4].map((n) => <span key={n} className="tag" data-selected={step === n} style={step === n ? { background: 'color-mix(in oklab, var(--accent) 14%, transparent)', color: 'var(--accent)' } : undefined}>{n}. {n === 1 ? 'File' : n === 2 ? 'Map' : n === 3 ? 'Preview' : 'Commit'}</span>)}
      </div>

      {step === 1 ? (
        <div>
          <label className="empty" style={{ cursor: 'pointer' }}>
            <FileUp size={20} aria-hidden />
            <span className="empty-title">Choose a CSV</span>
            <span className="small muted">Parsed on this device. The raw file never leaves the browser.</span>
            <input type="file" accept=".csv,text/csv" style={{ display: 'none' }} onChange={(e) => file(e.target.files?.[0] ?? null)} />
          </label>
          {error ? <p className="form-error" style={{ marginTop: 10 }}>{error}</p> : null}
        </div>
      ) : null}

      {step === 2 ? (
        <form className="form-grid two" onSubmit={(e) => { e.preventDefault(); runPreview() }}>
          <div className="row-between" style={{ gridColumn: '1 / -1' }}><span className="small muted">{filename} · {rows.length} rows · {headers.length} columns</span><button type="button" className="btn btn-ghost btn-sm" onClick={() => setStep(1)}>Change file</button></div>
          <label className="field"><span className="label">Ledger</span><select className="select" value={accountId} onChange={(e) => setAccountId(e.target.value)} required>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
          <label className="field"><span className="label">Profile name</span><input className="input" value={profile} onChange={(e) => setProfile(e.target.value)} /></label>
          {(['date', 'amount', 'description', 'category'] as const).map((key) => (
            <label className="field" key={key}><span className="label">{key[0]!.toUpperCase() + key.slice(1)}{key === 'date' || key === 'amount' ? '' : ' (optional)'}</span>
              <select className="select" value={map[key]} onChange={(e) => setMap({ ...map, [key]: e.target.value })} required={key === 'date' || key === 'amount'}>
                <option value="">—</option>{headers.map((h) => <option key={h} value={h}>{h}</option>)}
              </select>
            </label>
          ))}
          <div style={{ gridColumn: '1 / -1' }} className="row wrap">
            <button className="btn btn-primary" disabled={busy || !map.date || !map.amount}>{busy ? 'Checking…' : 'Preview rows'} <ArrowRight size={15} aria-hidden /></button>
          </div>
          {error ? <p className="form-error" style={{ gridColumn: '1 / -1' }}>{error}</p> : null}
        </form>
      ) : null}

      {step === 3 && preview ? (
        <div>
          <div className="row-between wrap" style={{ marginBottom: 12 }}>
            <span className="toast-inline">{preview.counts.new} new · {preview.counts.duplicate} duplicate · {preview.counts.invalid} invalid</span>
            <button className="btn btn-ghost btn-sm" onClick={() => setStep(2)}>Back to mapping</button>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Date</th><th className="right">Amount</th><th>Description</th><th>Category</th><th>Status</th></tr></thead>
              <tbody>{preview.rows.map((r, i) => <tr key={i}><td>{r.date}</td><td className="right mono">{r.amount === null ? '—' : r.amount.toFixed(2)}</td><td>{r.description || '—'}</td><td>{r.category || '—'}</td><td><span className={`tag ${r.status === 'New' ? 'success' : r.status === 'Duplicate' ? '' : 'danger'}`}>{r.status}</span>{r.reason ? <span className="small muted"> {r.reason}</span> : null}</td></tr>)}</tbody>
            </table>
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn btn-primary" disabled={busy || preview.counts.new === 0} onClick={commit}><Upload size={15} aria-hidden />{busy ? 'Committing…' : `Commit ${preview.counts.new}`}</button>
            {preview.counts.new === 0 ? <span className="small muted">Nothing new — this file was already imported.</span> : null}
          </div>
          {error ? <p className="form-error" style={{ marginTop: 10 }}>{error}</p> : null}
        </div>
      ) : null}

      {step === 4 && result?.ok ? (
        <div className="empty">
          <Check size={20} aria-hidden style={{ color: 'var(--success)' }} />
          <div className="empty-title">{result.data?.inserted ?? 0} new · {result.data?.duplicates ?? 0} duplicate</div>
          <p>Committed atomically. The ledger totals and balance cross-check have been refreshed.</p>
          <a className="btn btn-secondary btn-sm" href="/finance">Back to finance</a>
        </div>
      ) : null}
    </div>
  )
}
