import { Download } from 'lucide-react'
import { getSettingsData } from '@/lib/data'
import { METRICS, METRIC_KEYS } from '@/lib/domain/metrics'
import { relativeAge } from '@/lib/format'
import { AppearanceForm, TargetRow } from '@/components/settings-forms'
import { SyncButton } from '@/components/sync-button'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Settings' }

export default async function SettingsPage() {
  const data = await getSettingsData()
  const last = (source: string) => data.syncs.find((s) => s.source === source)
  const lyfta = last('lyfta'); const cses = last('cses')
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">Instrument setup</div>
          <h1 className="page-title" style={{ marginTop: 4 }}>Settings</h1>
        </div>
        <a className="btn btn-secondary" href="/api/export"><Download size={15} aria-hidden /> Export JSON</a>
      </header>

      <section id="targets">
        <div className="section-head"><h2 className="section-title">Targets</h2><span className="small muted">Changing a target writes a dated row</span></div>
        <p className="small muted" style={{ marginTop: 8, maxWidth: '72ch' }}>Targets start empty. A value saved today applies from today; history keeps the target that was in force then. Retire a metric by saving an empty target.</p>
        <div className="list" style={{ marginTop: 10 }}>
          {METRIC_KEYS.map((key) => {
            const history = data.targets.filter((t) => t.metric_key === key)
            return <TargetRow key={key} metric={METRICS[key]} current={history[0] ?? null} history={history} />
          })}
        </div>
      </section>

      <section id="integrations">
        <div className="section-head"><h2 className="section-title">Integrations</h2><span className="small muted">Secrets live server-side</span></div>
        <div className="grid-2" style={{ marginTop: 12 }}>
          <div className="card">
            <div className="row-between"><span className="metric-label">Lyfta</span><span className="tag">{data.settings?.lyfta_key_last4 ? `key ••••${data.settings.lyfta_key_last4}` : 'key configured'}</span></div>
            <p className="small muted" style={{ marginTop: 8 }}>{lyfta?.finished_at ? `Last sync ${relativeAge(lyfta.finished_at)} · ${lyfta.status}` : 'No sync yet'}</p>
            <div style={{ marginTop: 10 }}><SyncButton source="lyfta" /></div>
          </div>
          <div className="card">
            <div className="row-between"><span className="metric-label">CSES</span><span className="tag">{data.settings?.cses_user ?? 'configured'}</span></div>
            <p className="small muted" style={{ marginTop: 8 }}>{cses?.finished_at ? `Last sync ${relativeAge(cses.finished_at)} · ${cses.status}` : 'Never synced'}</p>
            <div style={{ marginTop: 10 }}><SyncButton source="cses" /></div>
            <p className="small muted" style={{ marginTop: 8 }}>Manual only. No scheduler exists for CSES.</p>
          </div>
        </div>
      </section>

      <section>
        <div className="section-head"><h2 className="section-title">Sync log</h2><span className="small muted">Last 20</span></div>
        {data.syncs.length === 0 ? <div className="empty" style={{ marginTop: 12 }}><div className="empty-title">No syncs yet.</div><p>Lyfta runs daily at 06:30 IST; CSES only when you press the button.</p></div> : (
          <div className="table-wrap" style={{ marginTop: 12 }}>
            <table className="table">
              <thead><tr><th>Started</th><th>Source</th><th>Trigger</th><th>Status</th><th className="right">Fetched</th><th className="right">New</th><th>Error</th></tr></thead>
              <tbody>{data.syncs.map((s) => <tr key={s.id}><td className="small">{new Date(s.started_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</td><td>{s.source}</td><td>{s.trigger}</td><td><span className={`tag ${s.status === 'ok' ? 'success' : s.status === 'error' ? 'danger' : ''}`}>{s.status}</span></td><td className="right mono">{s.fetched}</td><td className="right mono">{s.inserted}</td><td className="small muted">{s.error ?? '—'}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <div className="section-head"><h2 className="section-title">Appearance</h2></div>
        <div className="card" style={{ marginTop: 12 }}><AppearanceForm theme={data.settings?.theme ?? 'system'} timezone={data.settings?.timezone ?? 'Asia/Kolkata'} /></div>
      </section>

      <section>
        <div className="section-head"><h2 className="section-title">CSV profiles</h2></div>
        <p className="small muted" style={{ marginTop: 8 }}>Mapping is saved per import in the browser and on the batch record. Bank profiles are not a hidden dependency: the importer always shows the mapping step.</p>
      </section>

      <p className="small muted">Timezone Asia/Kolkata · single owner · no analytics, no third-party scripts.</p>
    </div>
  )
}
