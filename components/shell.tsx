'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import {
  CalendarDays, ChevronLeft, Code2, Dumbbell, Home, Layers, Menu, NotebookPen,
  Settings, Target, Wallet, X,
} from 'lucide-react'

const mainNav = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/goals', label: '2027', icon: Target },
  { href: '/finance', label: 'Finance', icon: Wallet },
  { href: '/fitness', label: 'Fitness', icon: Dumbbell },
  { href: '/habits', label: 'Habits', icon: NotebookPen },
  { href: '/cp', label: 'CP', icon: Code2 },
  { href: '/skills', label: 'Skills', icon: Layers },
  { href: '/settings', label: 'Settings', icon: Settings },
]

const moreNav = [
  { href: '/goals', label: '2027 resolutions', icon: Target },
  { href: '/finance', label: 'Finance', icon: Wallet },
  { href: '/cp', label: 'Competitive programming', icon: Code2 },
  { href: '/skills', label: 'Skills', icon: Layers },
  { href: '/skills/archive', label: 'Archive', icon: Layers },
  { href: '/settings', label: 'Settings', icon: Settings },
]

export function Shell({
  children,
  dateLine,
  syncLabel,
  syncState,
}: {
  children: React.ReactNode
  dateLine: string
  syncLabel: string
  syncState: 'ok' | 'stale' | 'error'
}) {
  const pathname = usePathname()
  const [collapsed, setCollapsed] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const moreRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    // Read the persisted sidebar state after hydration; SSR always renders expanded.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCollapsed(localStorage.getItem('axis-sidebar') === 'collapsed')
  }, [])

  useEffect(() => {
    if (moreOpen) moreRef.current?.showModal()
    else moreRef.current?.close()
  }, [moreOpen])

  function toggle() {
    setCollapsed((value) => {
      localStorage.setItem('axis-sidebar', value ? 'expanded' : 'collapsed')
      return !value
    })
  }

  const isActive = (href: string) => href === '/' ? pathname === '/' : pathname.startsWith(href)
  const mobileActive = (href: string) => href === '/' ? pathname === '/' : pathname.startsWith(href)
  const section = mainNav.find((n) => n.href === '/' ? pathname === '/' : pathname.startsWith(n.href))?.label ?? 'Axis'

  return (
    <div className="shell">
      <aside className="sidebar" data-collapsed={collapsed}>
        <div className="brand">
          <span className="brand-mark" aria-hidden />
          <span className="brand-name">Axis</span>
          <button className="collapse-btn" onClick={toggle} aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}>
            <ChevronLeft size={16} style={{ transform: collapsed ? 'rotate(180deg)' : undefined }} />
          </button>
        </div>
        <div className="side-year mono">2027 / personal</div>
        <nav className="nav" aria-label="Primary">
          {mainNav.map((item) => (
            <Link key={item.href} href={item.href} className="nav-link" aria-current={isActive(item.href) ? 'page' : undefined} title={item.label}>
              <item.icon aria-hidden />
              <span className="nav-label">{item.label}</span>
            </Link>
          ))}
        </nav>
        <div className="side-foot">
          <div>IST · single user</div>
          <div className="mono" style={{ marginTop: 4 }}>v1.0</div>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-context">
            <span className="topbar-word">Axis</span>
            <span className="topbar-slash" aria-hidden>/</span>
            <span className="topbar-section">{section}</span>
          </div>
          <div className="topbar-right">
            <span className="topbar-date mono">{dateLine}</span>
            <span className={`sync-dot ${syncState === 'ok' ? '' : syncState}`} aria-hidden />
            <span className="small muted topbar-sync" title="Last successful Lyfta sync">{syncLabel}</span>
            <Link href="/settings" className="icon-btn" aria-label="Settings">
              <Settings aria-hidden />
            </Link>
          </div>
        </header>

        <main className="content" id="main">
          {children}
        </main>
      </div>

      <nav className="mobile-nav" aria-label="Primary">
        <Link href="/" aria-current={mobileActive('/') ? 'page' : undefined}>
          <Home aria-hidden /><span>Home</span>
        </Link>
        <Link href="/habits" aria-current={mobileActive('/habits') ? 'page' : undefined}>
          <NotebookPen aria-hidden /><span>Log</span>
        </Link>
        <Link href="/fitness/planner" aria-current={mobileActive('/fitness/planner') ? 'page' : undefined}>
          <CalendarDays aria-hidden /><span>Plans</span>
        </Link>
        <button className="more-btn" onClick={() => setMoreOpen(true)} aria-haspopup="dialog">
          <Menu aria-hidden /><span>More</span>
        </button>
      </nav>

      <dialog ref={moreRef} onCancel={() => setMoreOpen(false)} onClose={() => setMoreOpen(false)} aria-label="More destinations" onClick={(e) => { if (e.target === e.currentTarget) setMoreOpen(false) }}>
        <div className="sheet" onClick={(e) => e.stopPropagation()}>
          <div className="sheet-handle" />
          <div className="row-between" style={{ marginBottom: 12 }}>
            <div className="section-title">More</div>
            <button className="icon-btn" onClick={() => setMoreOpen(false)} aria-label="Close"><X aria-hidden /></button>
          </div>
          <div className="list">
            {moreNav.map((item) => (
              <Link key={item.href} href={item.href} className="list-row" onClick={() => setMoreOpen(false)}>
                <item.icon size={18} aria-hidden />
                <span className="list-title">{item.label}</span>
              </Link>
            ))}
          </div>
        </div>
      </dialog>
    </div>
  )
}
