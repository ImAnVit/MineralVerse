import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseCif } from './cif'
import { classifyProvenance, sha256Hex, extractRetrieved, extractLicense } from './provenance'
import { BUNDLED_QUARTZ_CIF, buildQuartzRecord, recordFromCif } from '../data/library'

const dir = join(__dirname, '__fixtures__/cif')
const loadFixture = (name: string): string => readFileSync(join(dir, name), 'utf8')
const today = new Date().toISOString().slice(0, 10)

const QUARTZ_SHA256 = '573e4a570f2cf9e5c338cfb4f23c94fe6c6254de5ee90d9851204d912aa5ea48'

const CALC_CIF = `data_calc
_cell_length_a 5
_cell_length_b 5
_cell_length_c 5
_cell_angle_alpha 90
_cell_angle_beta 90
_cell_angle_gamma 90
_space_group_IT_number 1
_symmetry_space_group_name_H-M 'P 1'
_cell_formula_units_Z 1
_chemical_formula_sum 'Na'
_computing_structure_solution 'DFT VASP'
loop_
_space_group_symop_operation_xyz
x,y,z
loop_
_atom_site_label
_atom_site_fract_x
_atom_site_fract_y
_atom_site_fract_z
Na 0 0 0
`

const UNKNOWN_CIF = `data_unknown
_cell_length_a 5
_cell_length_b 5
_cell_length_c 5
_cell_angle_alpha 90
_cell_angle_beta 90
_cell_angle_gamma 90
_space_group_IT_number 1
_symmetry_space_group_name_H-M 'P 1'
_cell_formula_units_Z 1
loop_
_space_group_symop_operation_xyz
x,y,z
loop_
_atom_site_label
_atom_site_fract_x
_atom_site_fract_y
_atom_site_fract_z
Na 0 0 0
`

describe('classifyProvenance', () => {
  it('labels diffraction/refinement metadata as experimental', () => {
    const r = classifyProvenance({ _exptl_crystal_density_diffrn: '2.646', _diffrn_ambient_temperature: '293' })
    expect(r.kind).toBe('experimental')
    expect(r.evidence).toMatch(/diffrn|refine|experimental/i)
  })

  it('labels DFT/first-principles computing metadata as calculated', () => {
    const r = classifyProvenance({ _computing_structure_solution: 'DFT VASP' })
    expect(r.kind).toBe('calculated')
    expect(r.evidence).toMatch(/comput|DFT|VASP/i)
  })

  it('labels generic computing metadata (no diffraction) as calculated', () => {
    const r = classifyProvenance({ _computing_cell_refinement: 'some program' })
    expect(r.kind).toBe('calculated')
  })

  it('diffraction evidence wins over computing metadata', () => {
    const r = classifyProvenance({ _computing_structure_solution: 'DFT', _refine_ls_R_factor_all: '0.03' })
    expect(r.kind).toBe('experimental')
  })

  it('never defaults to experimental when no evidence is present', () => {
    const r = classifyProvenance({})
    expect(r.kind).toBe('unknown')
    expect(r.evidence).toMatch(/not established|no .*metadata|unverified/i)
  })
})

describe('parseCif provenance wiring', () => {
  it('classifies real quartz and rutile as experimental', () => {
    expect(parseCif(loadFixture('quartz-9000775.cif'), 'q').structure!.provenance.kind).toBe('experimental')
    expect(parseCif(loadFixture('rutile-9004141.cif'), 'r').structure!.provenance.kind).toBe('experimental')
  })

  it('classifies a DFT CIF as calculated', () => {
    const r = parseCif(CALC_CIF, 'calc')
    expect(r.structure).not.toBeNull()
    expect(r.structure!.provenance.kind).toBe('calculated')
  })

  it('classifies a metadata-free CIF as unknown, not experimental', () => {
    const r = parseCif(UNKNOWN_CIF, 'unknown')
    expect(r.structure).not.toBeNull()
    expect(r.structure!.provenance.kind).toBe('unknown')
  })
})

describe('sha256Hex', () => {
  it('matches the known SHA-256 of "abc"', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })

  it('is deterministic and 64 hex chars', async () => {
    const h = await sha256Hex(loadFixture('quartz-9000775.cif'))
    expect(h).toMatch(/^[0-9a-f]{64}$/)
    expect(await sha256Hex(loadFixture('quartz-9000775.cif'))).toBe(h)
  })
})

describe('header extraction', () => {
  it('reads the #$Date retrieval date', () => {
    expect(extractRetrieved(loadFixture('quartz-9000775.cif'))).toBe('2024-04-18')
    expect(extractRetrieved('data_x\n_cell_length_a 5\n')).toBeUndefined()
  })

  it('reads the COD attribution licence from the header', () => {
    expect(extractLicense(loadFixture('quartz-9000775.cif'))).toMatch(/attribution/i)
    expect(extractLicense('data_x\n_cell_length_a 5\n')).toBeUndefined()
  })
})

describe('recordFromCif preservation metadata', () => {
  it('populates filename, checksum, dates, source id/url and licence', async () => {
    const text = loadFixture('quartz-9000775.cif')
    const { record, errors } = await recordFromCif(text, 'quartz-9000775.cif')
    expect(errors).toEqual([])
    expect(record).not.toBeNull()
    const p = record!.structure.provenance
    expect(p.kind).toBe('experimental')
    expect(p.fileName).toBe('quartz-9000775.cif')
    expect(p.sha256).toBe(await sha256Hex(text))
    expect(p.imported).toBe(today)
    expect(p.retrieved).toBe('2024-04-18')
    expect(p.sourceId).toBe('9000775')
    expect(p.sourceUrl).toMatch(/crystallography\.net\/cod\/9000775/)
    expect(p.license).toMatch(/attribution/i)
    expect(record!.structure.rawCif).toBe(text)
  })

  it('still rejects an inconsistent CIF (preservation does not bypass validation)', async () => {
    const { record, errors } = await recordFromCif(loadFixture('synthetic/z-mismatch.cif'), 'z-mismatch.cif')
    expect(record).toBeNull()
    expect(errors.length).toBeGreaterThan(0)
  })

  it('derives an occupancy-aware formula when _chemical_formula_sum is absent', async () => {
    const { record, warnings } = await recordFromCif(UNKNOWN_CIF, 'unknown.cif')
    expect(record).not.toBeNull()
    expect(record!.formula).toBe('Na')
    expect(record!.structure.provenance.kind).toBe('unknown')
    expect(Array.isArray(warnings)).toBe(true)
  })
})

describe('buildQuartzRecord preservation metadata', () => {
  it('carries the precomputed checksum matching the bundled CIF text', async () => {
    const rec = buildQuartzRecord()
    const p = rec.structure.provenance
    expect(p.sha256).toBe(QUARTZ_SHA256)
    expect(p.sha256).toBe(await sha256Hex(BUNDLED_QUARTZ_CIF))
    expect(p.fileName).toBeTruthy()
    expect(p.sourceId).toBe('9000775')
    expect(p.sourceUrl).toMatch(/crystallography\.net\/cod\/9000775/)
    expect(p.retrieved).toBe('2024-04-18')
    expect(p.imported).toBeTruthy()
    expect(p.license).toMatch(/attribution/i)
    expect(p.kind).toBe('experimental')
  })
})