import { describe, expect, it } from 'vitest'
import { renderInvestigationReport } from './renderInvestigationReport.mjs'
import type { InvestigationManifest } from './renderInvestigationReport.mjs'

function manifest(): InvestigationManifest {
  return {
    format: 'mineralverse-investigation-manifest',
    manifestVersion: 1,
    schemaVersion: '1.0.0',
    investigation: {
      id: 'investigation-1',
      ordinal: 1,
      title: 'Legacy Si–O contrast',
      milestone: null,
      milestoneReference: 'Legacy Investigation 1',
      legacy: true,
    },
    question: {
      text: 'Does deposited beryl show a bridging contrast?',
      scope: 'Bundled beryl only.',
      hypothesis: null,
      hypothesisStatus: 'descriptive-question',
      decisionRule: 'Absolute contrast exceeds 0.010 Å.',
      evidence: [{ path: 'src/components/pages/InvestigationPage.tsx', pointer: '' }],
    },
    sources: [{
      id: 'beryl',
      mineral: 'Beryl',
      formula: 'Be3Al2Si6O18',
      identifiers: ['COD 9001018'],
      path: 'src/data/beryl.cif',
      bundlePath: 'sources/beryl.cif',
      sha256: 'a'.repeat(64),
      byteLength: 1234,
      role: 'registered structure',
    }],
    sample: {
      mineralIds: ['beryl'],
      structureIds: ['beryl'],
      sites: [{ sourceId: 'beryl', label: 'Si', siteIndex: 2, multiplicity: 12, coordination: 4 }],
      observationUnit: {
        definition: 'One crystallographic Si site.',
        count: 1,
        symmetryCopiesAreIndependent: false,
        specimenIndependence: 'Single determination.',
      },
    },
    specimens: [{ sourceId: 'beryl', relationship: 'single determination', independence: 'single-specimen', detail: 'No second specimen.' }],
    conditions: [{ sourceId: 'beryl', field: 'temperature', value: null, status: 'not-machine-readable', detail: 'No machine-readable value.' }],
    methods: [{
      id: 'legacy-geometry',
      name: 'Deposited-coordinate geometry',
      version: 'legacy',
      definition: 'Measure core Si–O distances.',
      implementationRefs: [{ path: 'src/lib/silicate.ts', role: 'production implementation' }],
      gates: ['Four bonded oxygen ligands required.'],
      tolerances: [{ quantity: 'contrast threshold', value: 0.01, unit: 'Å', purpose: 'operational-decision', scientificUncertainty: false }],
    }],
    results: {
      scientificOutcome: 'consistent',
      outcomeEvidence: { path: 'verification/p1.35/legacy-investigation-1.snapshot.json', pointer: '/outcome' },
      summary: 'The registered contrast meets the operational rule.',
      observations: [{
        id: 'beryl-delta',
        group: 'primary',
        subject: 'beryl Si',
        quantity: 'mean(Si–O2) − mean(Si–O1)',
        value: 0.0241,
        unit: 'Å',
        evidence: { path: 'verification/p1.35/legacy-investigation-1.snapshot.json', pointer: '/primary/differenceAngstrom' },
      }],
    },
    verification: {
      status: 'legacy-unverified',
      independentImplementation: false,
      artifacts: [],
      notes: ['No standalone verifier.'],
      gaps: ['Independent recomputation is not inspectable.'],
    },
    conclusion: { text: 'Consistent with the operational rule.', boundaries: ['No causal or statistical claim.'] },
    limitations: {
      items: ['Symmetry copies are not independent.'],
      uncertainty: { coordinateEsds: 'unavailable', covariance: 'unavailable', propagation: 'not-performed', tolerancesAreScientificUncertainty: false },
      independence: 'One structure and one determination.',
    },
    evidenceGaps: [{ id: 'independent-verifier', status: 'missing-artifact', detail: 'No verifier report.', impact: 'Independent verification cannot be claimed.' }],
    timestampPolicy: { generatedAt: null, policy: 'no-current-time', archiveMtime: '1980-01-01T00:00:00Z' },
  }
}

describe('renderInvestigationReport', () => {
  it('renders traceability, results, verification limits and evidence gaps', () => {
    const report = renderInvestigationReport(manifest())
    expect(report).toContain('# Legacy Si–O contrast')
    expect(report).toContain('legacy-unverified')
    expect(report).toContain('Does deposited beryl show a bridging contrast?')
    expect(report).toContain('sources/beryl.cif')
    expect(report).toContain('| 0.0241 | Å |')
    expect(report).toContain('verification/p1.35/legacy-investigation-1.snapshot.json#/primary/differenceAngstrom')
    expect(report).toContain('No standalone verifier.')
    expect(report).toContain('Independent recomputation is not inspectable.')
    expect(report).toContain('No causal or statistical claim.')
    expect(report).toContain('Symmetry copies are not independent.')
    expect(report).toContain('No verifier report.')
    expect(report).toContain('Independent verification cannot be claimed.')
    expect(report).toContain('No current-time timestamp')
  })

  it('is deterministic and keeps numerical thresholds separate from uncertainty', () => {
    const value = manifest()
    expect(renderInvestigationReport(value)).toBe(renderInvestigationReport(value))
    const report = renderInvestigationReport(value)
    expect(report).toContain('Reproducibility/operational thresholds are not scientific uncertainties')
    expect(report).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/)
  })
})
