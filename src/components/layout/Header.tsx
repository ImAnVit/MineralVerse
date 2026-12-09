import { useEffect, useRef } from 'react'
import { useStore, type Page } from '../../state/store'

const NAV: { id: Page; label: string }[] = [
  { id: 'explorer', label: 'Explorer' },
  { id: 'compare', label: 'Compare' },
  { id: 'investigation', label: 'Investigation' },
  { id: 'import', label: 'Import' },
  { id: 'data', label: 'Data & Sources' },
]

const MENU_QUERY = '(max-width: 900px)'

export function Header() {
  const page = useStore((s) => s.page)
  const setPage = useStore((s) => s.setPage)
  const minerals = useStore((s) => s.minerals)
  const activeId = useStore((s) => s.activeId)
  const setActiveMineral = useStore((s) => s.setActiveMineral)
  const menuOpen = useStore((s) => s.menuOpen)
  const setMenuOpen = useStore((s) => s.setMenuOpen)

  const toggleRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const wasOpen = useRef(false)

  useEffect(() => {
    const mq = window.matchMedia(MENU_QUERY)
    const onChange = () => {
      if (!mq.matches) setMenuOpen(false)
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [setMenuOpen])

  useEffect(() => {
    if (menuOpen) {
      menuRef.current?.querySelector<HTMLButtonElement>('.nav-btn')?.focus()
    } else if (wasOpen.current && toggleRef.current?.getClientRects().length) {
      toggleRef.current?.focus()
    }
    wasOpen.current = menuOpen
  }, [menuOpen])

  return (
    <header className="site-header">
      <div className="header-inner">
        <button type="button" className="brand" onClick={() => setPage('explorer')} aria-label="MineralVerse home">
          <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <path d="M16 2 27 9v14L16 30 5 23V9Z" stroke="url(#brand-g)" strokeWidth="1.8" />
            <path d="M16 2v28M5 9l11 7 11-7M5 23l11-7 11 7" stroke="#c084fc" strokeWidth="0.9" opacity="0.75" />
            <circle cx="16" cy="16" r="2.4" fill="#7dd3fc" />
            <defs>
              <linearGradient id="brand-g" x1="5" y1="2" x2="27" y2="30">
                <stop stopColor="#7dd3fc" />
                <stop offset="1" stopColor="#c084fc" />
              </linearGradient>
            </defs>
          </svg>
          <span className="brand-text">
            <strong>MineralVerse</strong>
            <em>digital mineral explorer</em>
          </span>
        </button>

        <div id="primary-menu" className={`header-menu${menuOpen ? ' open' : ''}`} ref={menuRef}>
          <nav className="main-nav" aria-label="Primary">
            {NAV.map((n) => (
              <button
                key={n.id}
                type="button"
                className={`nav-btn${page === n.id ? ' active' : ''}`}
                aria-current={page === n.id ? 'page' : undefined}
                onClick={() => setPage(n.id)}
              >
                {n.label}
              </button>
            ))}
          </nav>

          <div className="header-right">
            <select
              className="mineral-select"
              aria-label="Active mineral"
              value={activeId}
              onChange={(e) => setActiveMineral(e.target.value)}
            >
              {minerals.map((m) => (
                <option key={m.id} value={m.id}>{m.name} · {m.formula}</option>
              ))}
            </select>
            <span className="version-chip mono" title="Prototype preview — not published">v0.1 · preview</span>
          </div>
        </div>

        <button
          type="button"
          className="menu-toggle"
          ref={toggleRef}
          aria-expanded={menuOpen}
          aria-controls="primary-menu"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            {menuOpen ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>
    </header>
  )
}
