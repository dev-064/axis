import Link from 'next/link'
import { getAccounts } from '@/lib/data'
import { ImportWizard } from '@/components/import-wizard'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Import CSV' }

export default async function ImportPage() {
  const accounts = await getAccounts()
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <Link href="/finance" className="small muted">← Finance</Link>
          <h1 className="page-title" style={{ marginTop: 6 }}>Import CSV</h1>
        </div>
        <p className="page-sub" style={{ maxWidth: 380 }}>Parse locally, map the columns once, preview every row, then commit one atomic batch.</p>
      </header>
      <ImportWizard accounts={accounts.map((a) => ({ id: a.id, name: a.name }))} />
      <p className="small muted">Max 5,000 rows. Duplicate detection is a deterministic row hash. A re-import is a success with zero new rows.</p>
    </div>
  )
}
