import { useEffect } from 'react'
import { useActiveMineral, useStore, type Tab } from './state/store'
import { Header } from './components/layout/Header'
import { Toasts } from './components/layout/Toasts'
import { ExplorerPage } from './components/pages/ExplorerPage'
import { ComparePage } from './components/pages/ComparePage'
import { InvestigationPage } from './components/pages/InvestigationPage'
import { ImportPage } from './components/pages/ImportPage'
import { DataPage } from './components/pages/DataPage'

const TAB_ACCENT: Record<Tab, string> = {
  structure: '#7dd3fc',
  chemistry: '#f4b942',
  spectroscopy: '#c084fc',
  geology: '#4ade80',
}

const TAB_ORDER: Tab[] = ['structure', 'chemistry', 'spectroscopy', 'geology']

export default function App() {
  const page = useStore((s) => s.page)
  const tab = useStore((s) => s.tab)
  const mineral = useActiveMineral()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return
      }
      const s = useStore.getState()
      if (e.key === 'Escape') {
        s.select(null)
        return
      }
      if (s.page !== 'explorer') return
      if (e.key === 'r' || e.key === 'R') {
        s.sendViewCmd('reset')
      } else if (e.key === ' ') {
        e.preventDefault()
        s.setDisplay({ autoRotate: !s.display.autoRotate })
      } else if (['1', '2', '3', '4'].includes(e.key)) {
        s.setTab(TAB_ORDER[Number(e.key) - 1])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const accent = page === 'explorer' ? TAB_ACCENT[tab] : mineral.accent

  return (
    <div className="app" style={{ ['--accent' as string]: accent }}>
      <div className="bg-aurora" aria-hidden="true" />
      <div className="bg-grain" aria-hidden="true" />
      <Header />
      <main className="main">
        {page === 'explorer' && <ExplorerPage />}
        {page === 'compare' && <ComparePage />}
        {page === 'investigation' && <InvestigationPage />}
        {page === 'import' && <ImportPage />}
        {page === 'data' && <DataPage />}
      </main>
      <footer className="site-footer">
        <span>MineralVerse v0.1.0 · research preview</span>
        <span className="dim">
          provenance-labeled data · α-quartz reference: COD 9000775 · verify against primary sources before quantitative use
        </span>
      </footer>
      <Toasts />
    </div>
  )
}