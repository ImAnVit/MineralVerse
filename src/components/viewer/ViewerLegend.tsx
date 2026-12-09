import type { MineralRecord } from '../../types/mineral'
import type { SupercellResult } from '../../lib/crystal'
import { elementColor } from '../../lib/chemistry'
import { formatSupercell, supercellReductionNotice, type SupercellBudget } from '../../lib/renderBudget'
import { useStore } from '../../state/store'

export function ViewerLegend({
  mineral,
  data,
  budget,
}: {
  mineral: MineralRecord
  data: SupercellResult
  budget: SupercellBudget
}) {
  const palette = useStore((s) => s.display.palette)
  const s = mineral.structure
  const elementCounts = new Map<string, number>()
  for (const a of s.atoms) elementCounts.set(a.element, (elementCounts.get(a.element) ?? 0) + 1)
  const shownSupercell = budget.effective ?? budget.requested
  const reduction = supercellReductionNotice(budget.requested, budget.effective)

  return (
    <div className="viewer-legend">
      <div className="legend">
        {[...elementCounts.entries()].map(([el, n]) => (
          <span key={el} className="legend-item">
            <span className="element-dot" style={{ background: elementColor(el, palette) }} />
            {el} <span className="dim">×{n}/cell</span>
          </span>
        ))}
        <span className="legend-item dim">
          {data.atoms.length} atoms shown · {formatSupercell(shownSupercell)}
        </span>
        {reduction && (
          <span className="legend-item legend-note" role="status">
            {reduction}
          </span>
        )}
      </div>
    </div>
  )
}
