import type { Provenance, ProvenanceKind } from '../../types/mineral'
import { referenceById } from '../../data/references'

export const KIND_META: Record<ProvenanceKind, { label: string; color: string; description: string }> = {
  experimental: {
    label: 'Experimental',
    color: '#22d3ee',
    description: 'Measured data taken from a published experiment or a curated structure/spectrum database.',
  },
  literature: {
    label: 'Literature',
    color: '#60a5fa',
    description: 'Published reference values from handbooks or peer-reviewed papers.',
  },
  calculated: {
    label: 'Calculated',
    color: '#34d399',
    description: 'Derived in this app from the imported structure (geometry, density, d-spacings) or from published first-principles calculations.',
  },
  illustrative: {
    label: 'Illustrative',
    color: '#fbbf24',
    description: 'Schematic content drawn for explanation only — NOT measured or calculated values.',
  },
  encyclopedic: {
    label: 'Encyclopedic',
    color: '#c084fc',
    description: 'General mineralogical knowledge summarized from reference sources.',
  },
  unknown: {
    label: 'Unknown',
    color: '#94a3b8',
    description: 'Origin not established from the file metadata; treat as unverified.',
  },
}

export function ProvenanceBadge({
  provenance,
  compact = false,
  withSource = true,
}: {
  provenance: Provenance
  compact?: boolean
  withSource?: boolean
}) {
  const meta = KIND_META[provenance.kind]
  const ref = provenance.referenceId ? referenceById(provenance.referenceId) : undefined
  const tip = [meta.description, provenance.detail, ref ? `Reference: ${ref.citation}` : null]
    .filter(Boolean)
    .join('\n\n')
  return (
    <span
      className={`prov-badge${compact ? ' compact' : ''}`}
      style={{ ['--prov-color' as string]: meta.color }}
      title={tip}
      tabIndex={0}
    >
      <span className="prov-dot" />
      {meta.label}
      {withSource && !compact && <span className="prov-source">· {provenance.source}</span>}
    </span>
  )
}

export function ProvenanceLegend() {
  return (
    <div className="prov-legend">
      {(Object.keys(KIND_META) as ProvenanceKind[]).map((k) => (
        <div key={k} className="prov-legend-item">
          <ProvenanceBadge provenance={{ kind: k, source: '' }} withSource={false} />
          <p>{KIND_META[k].description}</p>
        </div>
      ))}
    </div>
  )
}