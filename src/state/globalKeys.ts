import type { AppState, Tab } from './store'

const TAB_ORDER: Tab[] = ['structure', 'chemistry', 'spectroscopy', 'geology']

export interface GlobalKeyEvent {
  key: string
  target: EventTarget | null
  preventDefault: () => void
}

export function handleGlobalKey(e: GlobalKeyEvent, s: AppState): void {
  // An open navigation menu consumes Escape, so closing it never also clears
  // the atom selection. Checked before the field guard because the menu holds
  // the mineral selector.
  if (e.key === 'Escape' && s.menuOpen) {
    s.setMenuOpen(false)
    return
  }
  const target = e.target as HTMLElement | null
  if (
    target &&
    (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
  ) {
    return
  }
  if (e.key === 'Escape') {
    s.select(null)
    return
  }
  if (s.page !== 'explorer') return
  if (e.key === 'r' || e.key === 'R') {
    s.sendViewCmd('reset')
  } else if (e.key === ' ') {
    // Space activates a focused button or link; swallowing it would leave the
    // navigation menu unreachable from the keyboard.
    if (target && (target.tagName === 'BUTTON' || target.tagName === 'A')) return
    e.preventDefault()
    s.setDisplay({ autoRotate: !s.display.autoRotate })
  } else if (['1', '2', '3', '4'].includes(e.key)) {
    s.setTab(TAB_ORDER[Number(e.key) - 1])
  }
}
