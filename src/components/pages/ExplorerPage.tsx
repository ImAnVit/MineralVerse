import { useEffect, useRef, useState } from 'react'
import { useStore, type Tab } from '../../state/store'
import { CrystalViewer } from '../viewer/CrystalViewer'
import { InfoPanel } from '../panels/InfoPanel'
import { ControlsPanel } from '../panels/ControlsPanel'
import { StructureTab } from '../panels/StructureTab'
import { ChemistryTab } from '../panels/ChemistryTab'
import { SpectroscopyTab } from '../panels/SpectroscopyTab'
import { GeologyTab } from '../panels/GeologyTab'

const TABS: { id: Tab; label: string; short: string }[] = [
  { id: 'structure', label: 'Crystal Structure', short: 'Structure' },
  { id: 'chemistry', label: 'Chemistry', short: 'Chemistry' },
  { id: 'spectroscopy', label: 'Spectroscopy', short: 'Spectroscopy' },
  { id: 'geology', label: 'Geological Information', short: 'Geology' },
]

export function ExplorerPage() {
  const tab = useStore((s) => s.tab)
  const setTab = useStore((s) => s.setTab)
  const tabsRef = useRef<HTMLDivElement>(null)
  const [tabsEdge, setTabsEdge] = useState<'none' | 'start' | 'end' | 'both'>('none')

  useEffect(() => {
    const el = tabsRef.current
    if (!el) return
    const update = () => {
      const max = el.scrollWidth - el.clientWidth
      if (max <= 1) return setTabsEdge('none')
      if (el.scrollLeft <= 1) return setTabsEdge('end')
      setTabsEdge(el.scrollLeft >= max - 1 ? 'start' : 'both')
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => {
      el.removeEventListener('scroll', update)
      observer.disconnect()
    }
  }, [])

  return (
    <div className="explorer">
      <div className="explorer-top">
        <aside className="explorer-side">
          <InfoPanel />
          <ControlsPanel />
        </aside>
        <CrystalViewer />
      </div>

      <div className="tabs-bar" role="tablist" aria-label="Mineral data sections" ref={tabsRef} data-edge={tabsEdge}>
        {TABS.map((t, i) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            className={`tab-btn${tab === t.id ? ' active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            <span className="tab-key mono">{i + 1}</span>
            <span className="tab-label-full">{t.label}</span>
            <span className="tab-label-short">{t.short}</span>
          </button>
        ))}
      </div>

      <div
        className="tab-panel"
        role="tabpanel"
        id={`panel-${tab}`}
        aria-labelledby={`tab-${tab}`}
      >
        {tab === 'structure' && <StructureTab />}
        {tab === 'chemistry' && <ChemistryTab />}
        {tab === 'spectroscopy' && <SpectroscopyTab />}
        {tab === 'geology' && <GeologyTab />}
      </div>
    </div>
  )
}