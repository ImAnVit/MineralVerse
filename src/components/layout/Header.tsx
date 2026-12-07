import { useStore, type Page } from '../../state/store'

const NAV: { id: Page; label: string }[] = [
  { id: 'explorer', label: 'Explorer' },
  { id: 'compare', label: 'Compare' },
  { id: 'investigation', label: 'Investigation' },
  { id: 'import', label: 'Import' },
  { id: 'data', label: 'Data & Sources' },
]

export function Header() {
  const page = useStore((s) => s.page)
  const setPage = useStore((s) => s.setPage)
  const minerals = useStore((s) => s.minerals)
  const activeId = useStore((s) => s.activeId)
  const setActiveMineral = useStore((s) => s.setActiveMineral)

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
    </header>
  )
}