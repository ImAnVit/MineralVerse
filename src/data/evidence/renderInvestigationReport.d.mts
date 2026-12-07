export function renderInvestigationReport(manifest: InvestigationManifest): string

export interface EvidencePointer {
  path: string
  pointer: string
}

export interface InvestigationSource {
  id: string
  mineral: string
  formula: string
  identifiers: string[]
  path: string
  bundlePath: string
  sha256: string
  byteLength: number
  role: string
}

export interface InvestigationSite {
  sourceId: string
  label: string
  siteIndex: number
  multiplicity: number
  coordination: number
}

export interface InvestigationCondition {
  sourceId: string
  field: string
  value: string | null
  status: string
  detail: string
}

export interface InvestigationTolerance {
  quantity: string
  value: number
  unit: string
  purpose: 'reproducibility' | 'operational-decision'
  scientificUncertainty: false
}

export interface InvestigationMethod {
  id: string
  name: string
  version: string
  definition: string
  implementationRefs: Array<{ path: string; role: string }>
  gates: string[]
  tolerances: InvestigationTolerance[]
}

export interface InvestigationObservation {
  id: string
  group: string
  subject: string
  quantity: string
  value: number | string | boolean
  unit: string
  evidence: EvidencePointer
}

export interface InvestigationArtifact {
  path: string
  sha256: string
  kind: string
  role: string
}

export interface InvestigationManifest {
  format: 'mineralverse-investigation-manifest'
  manifestVersion: 1
  schemaVersion: '1.0.0'
  investigation: {
    id: string
    ordinal: number
    title: string
    milestone: string | null
    milestoneReference: string
    legacy: boolean
  }
  question: {
    text: string
    scope: string
    hypothesis: string | null
    hypothesisStatus: string
    decisionRule: string | null
    evidence: EvidencePointer[]
  }
  sources: InvestigationSource[]
  sample: {
    mineralIds: string[]
    structureIds: string[]
    sites: InvestigationSite[]
    observationUnit: {
      definition: string
      count: number
      symmetryCopiesAreIndependent: false
      specimenIndependence: string
    }
  }
  specimens: Array<{ sourceId: string; relationship: string; independence: string; detail: string }>
  conditions: InvestigationCondition[]
  methods: InvestigationMethod[]
  results: {
    scientificOutcome: string
    outcomeEvidence: EvidencePointer
    summary: string
    observations: InvestigationObservation[]
  }
  verification: {
    status: 'pass' | 'legacy-unverified' | 'review' | 'unresolved' | 'fail' | 'not-established'
    independentImplementation: boolean
    artifacts: InvestigationArtifact[]
    notes: string[]
    gaps: string[]
  }
  conclusion: { text: string; boundaries: string[] }
  limitations: {
    items: string[]
    uncertainty: {
      coordinateEsds: string | null
      covariance: string | null
      propagation: 'not-performed'
      tolerancesAreScientificUncertainty: false
    }
    independence: string
  }
  evidenceGaps: Array<{ id: string; status: string; detail: string; impact: string }>
  timestampPolicy: {
    generatedAt: null
    policy: 'no-current-time'
    archiveMtime: '1980-01-01T00:00:00Z'
  }
}
