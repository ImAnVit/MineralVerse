import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { AppState } from '../../state/store'

const state = vi.hoisted(() => ({
  page: 'explorer',
  menuOpen: false,
  minerals: [{ id: 'quartz', name: 'α-Quartz', formula: 'SiO2' }],
  activeId: 'quartz',
}))

vi.mock('../../state/store', () => ({
  useStore: <T,>(selector: (s: Record<string, unknown>) => T): T =>
    selector({
      page: state.page,
      setPage: () => {},
      minerals: state.minerals,
      activeId: state.activeId,
      setActiveMineral: () => {},
      menuOpen: state.menuOpen,
      setMenuOpen: () => {},
    }),
}))

async function render(): Promise<string> {
  const { Header } = await import('./Header')
  return renderToStaticMarkup(createElement(Header))
}

describe('Header navigation', () => {
  it('offers a labelled menu button that controls the primary menu', async () => {
    state.menuOpen = false
    const markup = await render()
    expect(markup).toContain('class="menu-toggle"')
    expect(markup).toContain('aria-expanded="false"')
    expect(markup).toContain('aria-controls="primary-menu"')
    expect(markup).toContain('aria-label="Open navigation menu"')
    expect(markup).toContain('id="primary-menu"')
    expect(markup).toContain('class="header-menu"')
  })

  it('reports the expanded state when the menu is open', async () => {
    state.menuOpen = true
    const markup = await render()
    expect(markup).toContain('aria-expanded="true"')
    expect(markup).toContain('aria-label="Close navigation menu"')
    expect(markup).toContain('class="header-menu open"')
    state.menuOpen = false
  })

  it('keeps all five destinations and the mineral selector inside the menu', async () => {
    const markup = await render()
    const start = markup.indexOf('id="primary-menu"')
    expect(start).toBeGreaterThan(-1)
    const menu = markup.slice(start)
    for (const label of ['Explorer', 'Compare', 'Investigation', 'Import', 'Data &amp; Sources']) {
      expect(menu).toContain(label)
    }
    expect(menu).toContain('class="mineral-select"')
    expect(menu).toContain('aria-label="Active mineral"')
  })

  it('marks the active destination for assistive technology', async () => {
    state.page = 'data'
    const markup = await render()
    expect(markup).toContain('aria-current="page"')
    state.page = 'explorer'
  })
})

describe('global key handling', () => {
  const base = () => ({
    page: 'explorer',
    menuOpen: false,
    selectedAtom: 7,
    display: { autoRotate: false },
    select: vi.fn(),
    setMenuOpen: vi.fn(),
    setDisplay: vi.fn(),
    setTab: vi.fn(),
    sendViewCmd: vi.fn(),
  })

  const key = (k: string, target: unknown = null) => ({ key: k, target, preventDefault: vi.fn() })

  async function handle(e: { key: string; target: unknown; preventDefault: () => void }, s: unknown) {
    const { handleGlobalKey } = await import('../../state/globalKeys')
    handleGlobalKey(e as never, s as AppState)
  }

  it('closes an open menu on Escape without clearing the atom selection', async () => {
    const s = { ...base(), menuOpen: true }
    await handle(key('Escape'), s)
    expect(s.setMenuOpen).toHaveBeenCalledWith(false)
    expect(s.select).not.toHaveBeenCalled()
  })

  it('closes an open menu on Escape even while focus is in the mineral selector', async () => {
    const s = { ...base(), menuOpen: true }
    await handle(key('Escape', { tagName: 'SELECT', isContentEditable: false }), s)
    expect(s.setMenuOpen).toHaveBeenCalledWith(false)
    expect(s.select).not.toHaveBeenCalled()
  })

  it('still clears the atom selection on Escape when the menu is closed', async () => {
    const s = base()
    await handle(key('Escape'), s)
    expect(s.select).toHaveBeenCalledWith(null)
    expect(s.setMenuOpen).not.toHaveBeenCalled()
  })

  it('leaves fields alone when the menu is closed', async () => {
    const s = base()
    await handle(key('Escape', { tagName: 'INPUT', isContentEditable: false }), s)
    expect(s.select).not.toHaveBeenCalled()
  })

  it('keeps the viewer shortcuts unchanged', async () => {
    const s = base()
    await handle(key('r'), s)
    expect(s.sendViewCmd).toHaveBeenCalledWith('reset')
    await handle(key(' '), s)
    expect(s.setDisplay).toHaveBeenCalledWith({ autoRotate: true })
    await handle(key('3'), s)
    expect(s.setTab).toHaveBeenCalledWith('spectroscopy')
  })

  it('ignores viewer shortcuts away from the Explorer', async () => {
    const s = { ...base(), page: 'compare' }
    await handle(key('r'), s)
    expect(s.sendViewCmd).not.toHaveBeenCalled()
  })

  it('leaves Space to a focused button so the menu stays keyboard operable', async () => {
    const s = base()
    const e = key(' ', { tagName: 'BUTTON', isContentEditable: false })
    await handle(e, s)
    expect(s.setDisplay).not.toHaveBeenCalled()
    expect(e.preventDefault).not.toHaveBeenCalled()
  })

  it('leaves Space to a focused link', async () => {
    const s = base()
    const e = key(' ', { tagName: 'A', isContentEditable: false })
    await handle(e, s)
    expect(s.setDisplay).not.toHaveBeenCalled()
    expect(e.preventDefault).not.toHaveBeenCalled()
  })
})
