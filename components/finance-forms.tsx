'use client'

import { useState } from 'react'
import { Pencil } from 'lucide-react'
import { addBalanceSnapshot, upsertHolding, type ActionResult } from '@/app/actions'
import { useActionState } from 'react'
import { todayLocal } from '@/lib/domain/dates'

const initial: ActionResult = { ok: true }

export function BalanceButton({ account }: { account: { id: string; name: string; balance: number | null } }) {
  const [open, setOpen] = useState(false)
  const [state, action, pending] = useActionState(addBalanceSnapshot, initial)
  return (
    <>
      <button className="btn btn-ghost btn-sm" onClick={() => setOpen(true)}><Pencil size={13} aria-hidden /> Update balance</button>
      {open ? (
        <div role="dialog" aria-modal="true" aria-label={`Update ${account.name} balance`} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.55)', display: 'grid', placeItems: 'center', zIndex: 50, padding: 16 }} onClick={(e) => { if (e.target === e.currentTarget) setOpen(false) }}>
          <div className="dialog-panel">
            <div className="dialog-head"><h2 className="dialog-title">Update {account.name}</h2><button className="icon-btn" onClick={() => setOpen(false)} aria-label="Close">×</button></div>
            <form action={action} className="form-grid">
              <input type="hidden" name="account_id" value={account.id} />
              <label className="field"><span className="label">Balance (₹)</span><input className="input" type="number" step="0.01" name="balance" defaultValue={account.balance ?? ''} inputMode="decimal" required /></label>
              <label className="field"><span className="label">As of</span><input className="input" type="date" name="as_of_date" defaultValue={todayLocal()} required /></label>
              <label className="field"><span className="label">Note (optional)</span><input className="input" name="note" maxLength={200} /></label>
              <button className="btn btn-primary" disabled={pending}>{pending ? 'Saving…' : 'Save balance'}</button>
              {state.message ? <p className={state.ok ? 'small muted' : 'form-error'} role="status">{state.message}</p> : null}
            </form>
          </div>
        </div>
      ) : null}
    </>
  )
}

export function HoldingForm({ accountId, holding }: { accountId: string; holding?: { id: string; name: string; asset_class: string; value: number; units: number | null } }) {
  const [open, setOpen] = useState(false)
  const [state, action, pending] = useActionState(upsertHolding, initial)
  return (
    <>
      <button className="btn btn-secondary btn-sm" onClick={() => setOpen(true)}>{holding ? 'Edit holding' : 'Add holding'}</button>
      {open ? (
        <div role="dialog" aria-modal="true" aria-label="Holding" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.55)', display: 'grid', placeItems: 'center', zIndex: 50, padding: 16 }} onClick={(e) => { if (e.target === e.currentTarget) setOpen(false) }}>
          <div className="dialog-panel">
            <div className="dialog-head"><h2 className="dialog-title">{holding ? 'Edit holding' : 'Add holding'}</h2><button className="icon-btn" onClick={() => setOpen(false)} aria-label="Close">×</button></div>
            <form action={action} className="form-grid two">
              <input type="hidden" name="account_id" value={accountId} />
              {holding ? <input type="hidden" name="id" value={holding.id} /> : null}
              <label className="field" style={{ gridColumn: '1 / -1' }}><span className="label">Name</span><input className="input" name="name" defaultValue={holding?.name ?? ''} required maxLength={80} placeholder="Nifty 50 index fund" /></label>
              <label className="field"><span className="label">Asset class</span><select className="select" name="asset_class" defaultValue={holding?.asset_class ?? 'equity_mf'}><option value="equity_mf">Equity & MF</option><option value="fixed_income">Fixed income & FD</option><option value="gold">Gold</option><option value="liquid">Liquid & cash</option></select></label>
              <label className="field"><span className="label">Value (₹)</span><input className="input" type="number" name="value" step="0.01" min="0" defaultValue={holding?.value ?? ''} required inputMode="decimal" /></label>
              <label className="field"><span className="label">Units (optional)</span><input className="input" type="number" name="units" step="0.0001" min="0" defaultValue={holding?.units ?? ''} inputMode="decimal" /></label>
              <div className="row" style={{ gridColumn: '1 / -1' }}><button className="btn btn-primary" disabled={pending}>{pending ? 'Saving…' : 'Save holding'}</button></div>
              {state.message ? <p className={state.ok ? 'small muted' : 'form-error'} style={{ gridColumn: '1 / -1' }} role="status">{state.message}</p> : null}
            </form>
          </div>
        </div>
      ) : null}
    </>
  )
}
