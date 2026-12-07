import type { MineralProperties, Provenance } from '../types/mineral'

// The only source consulted for gypsum is the COD 2300258 neutron powder
// diffraction file. It is a structure determination, not an encyclopedic entry:
// it reports no physical, optical or geological property. Nothing below is
// inferred from the structure, and no value is borrowed from the separate
// gypsum-I-5000039 (I2/c) determination kept as a regression fixture.
const SILENT = (detail: string): Provenance => ({
  kind: 'unknown',
  source: 'COD 2300258 · Henry, Weller & Wilson (2009)',
  referenceId: 'henry2009',
  detail,
})

const NOT_REPORTED = 'Not reported in the COD 2300258 source file.'

const NO_ENCYCLOPEDIC =
  'COD 2300258 is a crystallographic structure file and reports no such property. No encyclopedic source was curated for gypsum, so no value is asserted.'

const CALC = (detail: string): Provenance => ({
  kind: 'calculated',
  source: 'This app · from the bundled cell',
  referenceId: 'henry2009',
  detail,
})

export const GYPSUM_PROPERTIES: MineralProperties = {
  hardness: { label: 'Hardness (Mohs)', value: NOT_REPORTED, provenance: SILENT(NO_ENCYCLOPEDIC) },
  density: {
    label: 'Density',
    value: '2.30576 g/cm³ (calculated from Z = 4, CaSO4·2H2O and V = 495.95 Å³; not a reported measurement)',
    provenance: CALC(
      'Derived live by the app as (Z × M) / (N_A × V) with Z = 4, M = 172.164 g/mol for CaSO4·2H2O and the reported cell volume V = 495.95 Å³.',
    ),
    note: 'COD 2300258 carries no _exptl_crystal_density_diffrn and no _exptl_crystal_density_meas tag, so the parser leaves both density fields null and this is not a reported measurement. The value is computed from the structural formula CaSO4·2H2O (M = 172.164 g/mol), Z = 4 and the reported cell volume V = 495.95 Å³; using the volume recomputed from the lattice parameters (495.94676 Å³) instead gives 2.30577 g/cm³. The separate gypsum-I-5000039 determination does report a measured density, and that number is deliberately not carried into this record.',
  },
  luster: { label: 'Luster', value: NOT_REPORTED, provenance: SILENT(NO_ENCYCLOPEDIC) },
  streak: { label: 'Streak', value: NOT_REPORTED, provenance: SILENT(NO_ENCYCLOPEDIC) },
  fracture: { label: 'Fracture', value: NOT_REPORTED, provenance: SILENT(NO_ENCYCLOPEDIC) },
  cleavage: { label: 'Cleavage', value: NOT_REPORTED, provenance: SILENT(NO_ENCYCLOPEDIC) },
  tenacity: { label: 'Tenacity', value: NOT_REPORTED, provenance: SILENT(NO_ENCYCLOPEDIC) },
  diaphaneity: { label: 'Diaphaneity', value: NOT_REPORTED, provenance: SILENT(NO_ENCYCLOPEDIC) },
  piezoelectric: {
    label: 'Piezoelectricity',
    value: NOT_REPORTED,
    provenance: SILENT(
      `${NO_ENCYCLOPEDIC} No value is inferred from the centrosymmetric space group C 1 2/c 1 (#15).`,
    ),
  },
  meltingPoint: { label: 'Melting point', value: NOT_REPORTED, provenance: SILENT(NO_ENCYCLOPEDIC) },
  phaseTransition: {
    label: 'Phase transition',
    value: NOT_REPORTED,
    provenance: SILENT(
      `${NO_ENCYCLOPEDIC} The 300 K measurement temperature in _cell_measurement_temperature is a refinement condition, not a reported transition.`,
    ),
  },
  // No optical measurement exists in this source, so the list is empty rather
  // than populated with placeholder entries.
  optical: [],
  // The file has no _atom_type_oxidation_number column. Ca²⁺/S⁶⁺/O²⁻ appear in
  // the unrelated gypsum-I-5000039 fixture and are not borrowed.
  oxidationStates: [],
  bonding: {
    text: NOT_REPORTED,
    provenance: SILENT(
      `${NO_ENCYCLOPEDIC} The structure panel shows the atomic arrangement and the geometric bond criterion reported by the CIF; neither is a bond-order or bond-valence analysis.`,
    ),
  },
}

export const GYPSUM_ACCENT = '#e2e8f0'