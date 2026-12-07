export type ProvenanceKind =
  | 'experimental'
  | 'literature'
  | 'calculated'
  | 'illustrative'
  | 'encyclopedic'
  | 'unknown'

export interface Provenance {
  kind: ProvenanceKind
  source: string
  referenceId?: string
  detail?: string
  accessed?: string
  fileName?: string
  sha256?: string
  sourceUrl?: string
  sourceId?: string
  retrieved?: string
  imported?: string
  license?: string
}

export type CrystalSystem =
  | 'triclinic'
  | 'monoclinic'
  | 'orthorhombic'
  | 'tetragonal'
  | 'trigonal'
  | 'hexagonal'
  | 'cubic'

export interface Lattice {
  a: number
  b: number
  c: number
  alpha: number
  beta: number
  gamma: number
}

// Deposited numerics, kept as written alongside any parenthetical e.s.d. the
// depositor reported. Absent e.s.d.s stay null; nothing is propagated or
// derived here — these values are evidence, not calculated quantities.
export interface ReportedCellQuantities {
  a: Quantity
  b: Quantity
  c: Quantity
  alpha: Quantity
  beta: Quantity
  gamma: Quantity
  volume: Quantity
  codOriginalVolume: Quantity
}

export interface ReportedSiteQuantities {
  fract: [Quantity, Quantity, Quantity]
  occupancy: Quantity
  uiso: Quantity
  uij: [Quantity, Quantity, Quantity, Quantity, Quantity, Quantity] | null
}

export interface ReportedGeometryRow {
  labels: string[]
  value: Quantity
  symmetry: string[]
}

export interface ReportedQuantities {
  cell: ReportedCellQuantities
  bonds: ReportedGeometryRow[]
  angles: ReportedGeometryRow[]
}

export interface CifSite {
  label: string
  element: string
  fract: [number, number, number]
  occupancy: number
  multiplicity: number
  wyckoff: string | null
  uij: [number, number, number, number, number, number] | null
  reported?: ReportedSiteQuantities
}

export interface UnitCellAtom {
  id: number
  element: string
  label: string
  fract: [number, number, number]
  siteIndex: number
  occupancy: number
}

export interface ValidationReport {
  errors: string[]
  warnings: string[]
  info: string[]
}

export interface StructureData {
  lattice: Lattice
  volume: number
  z: number | null
  spaceGroupName: string
  spaceGroupNumber: number | null
  crystalSystem: CrystalSystem
  symmetryOperations: string[]
  sites: CifSite[]
  atoms: UnitCellAtom[]
  reported?: ReportedQuantities
  densityDiffraction: number | null
  densityMeasured: number | null
  conditions: string | null
  provenance: Provenance
  rawCif: string
  validation: ValidationReport
}

export interface PropertyValue {
  label: string
  value: string
  provenance: Provenance
  note?: string
}

export interface RamanPeak {
  position: number
  symmetry: string | null
  mode: string | null
  weak: boolean
  relIntensity: number
  fwhm: number
}

export interface RamanDataset {
  peaks: RamanPeak[]
  excitationNm: number | null
  positionsProvenance: Provenance
  symmetryProvenance: Provenance
  shapeProvenance: Provenance
  note: string
}

export interface Variety {
  name: string
  color: string
  cause: string
}

export interface Polymorph {
  name: string
  formula: string
  stability: string
}

export interface GeologyInfo {
  occurrence: { title: string; text: string }[]
  formation: string
  stabilityNote: PropertyValue
  polymorphs: Polymorph[]
  varieties: Variety[]
  uses: string[]
  localities: { name: string; note: string }[]
  provenance: Provenance
}

export interface MineralProperties {
  hardness: PropertyValue
  density: PropertyValue
  luster: PropertyValue
  streak: PropertyValue
  fracture: PropertyValue
  cleavage: PropertyValue
  tenacity: PropertyValue
  diaphaneity: PropertyValue
  piezoelectric: PropertyValue
  meltingPoint: PropertyValue
  phaseTransition: PropertyValue
  optical: PropertyValue[]
  oxidationStates: { element: string; state: string }[]
  bonding: { text: string; provenance: Provenance }
}

export interface MineralRecord {
  schemaVersion: '1.0.0'
  id: string
  name: string
  formula: string
  accent: string
  bundled: boolean
  structure: StructureData
  properties: MineralProperties | null
  raman: RamanDataset | null
  geology: GeologyInfo | null
  sources: string[]
}

export interface SourceRef {
  id: string
  citation: string
  url?: string
  doi?: string
  usedFor: string
  accessed?: string
}

export type QuantityKind = 'ratio' | 'interval' | 'ordinal' | 'categorical' | 'text'

export type ValueStatus = 'present' | 'missing' | 'unknown' | 'not_applicable'

export type SuKind =
  | 'cif_parenthetical'
  | 'reported_sd'
  | 'reported_se'
  | 'instrument_spec'
  | 'unspecified'

export interface Quantity {
  status: ValueStatus
  value: number | null
  unit: string | null
  su: number | null
  suKind: SuKind | null
  kind: QuantityKind
  literal: string | null
}