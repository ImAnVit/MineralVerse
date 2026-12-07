import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseCif } from './cif'
import { classifyMessage, UNCLASSIFIED } from './validateCodes'

// One hand-written example per rule. The expected code is a literal, never
// derived from the classifier, so a wrong or missing pattern fails here.
const CASES: [string, string][] = [
  ['The file could not be tokenized as CIF.', 'CIF_TOKENIZE_FAILED'],
  ['No data_ block found — this does not appear to be a CIF file.', 'CIF_NO_DATA_BLOCK'],
  ['Missing or invalid unit-cell lengths (_cell_length_a/b/c).', 'CELL_LENGTHS_MISSING'],
  ['Unit-cell lengths must be positive.', 'CELL_LENGTHS_NONPOSITIVE'],
  ['Cell angle beta must be between 0 and 180°.', 'CELL_ANGLE_OUT_OF_RANGE'],
  [
    'Unsupported symmetry operation "x+1/2,y,z" (only linear ±x/±y/±z terms with rational translations are supported).',
    'SYMOP_UNSUPPORTED',
  ],
  [
    'Generated symmetry operation "-x,y,-z" for P 1 21/c 1 could not be parsed.',
    'SYMOP_GENERATED_UNPARSEABLE',
  ],
  [
    'Space group could not be resolved and no symmetry operations were provided; symmetry expansion is not possible (refusing to assume P1).',
    'SG_UNRESOLVED',
  ],
  ['No atom sites found (_atom_site_label / _atom_site_fract_x/y/z).', 'ATOM_SITES_MISSING'],
  ['Unknown element symbol at site "Xx1" (Xx).', 'ELEMENT_UNKNOWN'],
  ['Invalid fractional coordinates at site "O2".', 'FRACT_COORDS_INVALID'],
  ['Invalid occupancy (0) at site "Na1".', 'OCCUPANCY_INVALID'],
  ['Symmetry expansion produced no atoms.', 'EXPANSION_EMPTY'],
  ['Unusually large cell dimension (> 1000 Å) — verify the file.', 'CELL_DIMENSION_LARGE'],
  [
    'Space group number not provided; crystal system inferred from the Hermann–Mauguin symbol.',
    'SG_NUMBER_MISSING',
  ],
  ['Site "K1" has partial occupancy (0.5); rendered at full sphere size.', 'PARTIAL_OCCUPANCY'],
  ['Site "O1": declared multiplicity 4 differs from expanded count 8.', 'MULTIPLICITY_MISMATCH'],
  ['Large unit cell (4096 atoms); rendering may be slow.', 'LARGE_CELL'],
  [
    'Reported cell volume (113.1 Å³) differs from the value computed from cell parameters (112.974 Å³).',
    'CELL_VOLUME_MISMATCH',
  ],
  ['File contains 2 data blocks; the first (quartz) was used.', 'MULTIPLE_DATA_BLOCKS'],
  [
    'Crystal system taken from _symmetry_cell_setting; International Tables number not provided.',
    'SG_NUMBER_FROM_CELL_SETTING',
  ],
  ['16 symmetry operations applied.', 'SYMOP_APPLIED'],
  ['1 symmetry operation applied.', 'SYMOP_APPLIED'],
  [
    'No symmetry operations in the CIF; generated 4 from C 1 2/c 1 (Hall -C 2yc).',
    'SYMOP_GENERATED',
  ],
  ['Element for site "Si1" derived from its label.', 'ELEMENT_DERIVED_FROM_LABEL'],
  [
    'Merged 14 duplicate atom position(s) reproduced across symmetry-equivalent sites.',
    'DUPLICATE_ATOMS_MERGED',
  ],
  ['Asymmetric unit: 3 site(s) → 9 atoms in the unit cell.', 'CELL_CONTENTS_SUMMARY'],
  [
    'Z or chemical formula not provided; cell-content composition check skipped.',
    'COMPOSITION_SKIPPED',
  ],
  ['Chemical formula "Si O2 (?)" could not be parsed; composition check skipped.', 'FORMULA_UNPARSEABLE'],
  [
    'Cell contents for O (6.000) disagree with Z×formula (8.000); difference 2.000 (25.0%).',
    'CELL_CONTENTS_MISMATCH',
  ],
  [
    'Hydrogen appears in the chemical formula but no H sites were located; hydrogen positions are unrefined.',
    'H_UNLOCATED',
  ],
  [
    'Density from Z×formula (2.650 g/cm³) differs from the reported density (2.200 g/cm³) by 20.5% (>5%).',
    'DENSITY_REL_GT_5PCT',
  ],
  [
    'Density from Z×formula (2.650 g/cm³) differs from the reported density (2.580 g/cm³) by 2.7%.',
    'DENSITY_REL_GT_2PCT',
  ],
  ['No reported density; density cross-check skipped.', 'DENSITY_SKIPPED'],
  [
    'Density from the located cell contents (2.410 g/cm³) differs from Z×formula (2.650 g/cm³) by 9.1%; atoms may be missing or partially occupied.',
    'DENSITY_CONTENTS_MISMATCH',
  ],
  [
    'Symmetry operations do not include the identity (x,y,z); the set is not a valid space group.',
    'SYMOP_NO_IDENTITY',
  ],
  [
    'Symmetry operations are not closed under composition; the set is incomplete or inconsistent.',
    'SYMOP_NOT_CLOSED',
  ],
  [
    'Symmetry operation count (4) is not valid for space group 15 (C 1 2/c 1 expects 8).',
    'SYMOP_COUNT_INVALID',
  ],
  [
    'Hermann–Mauguin symbol "P 63/m m c" resolves to space group 194, but the declared International Tables number is 186.',
    'SG_HM_NUMBER_CONFLICT',
  ],
  [
    'Atoms O1 and O2 are 0.412 Å apart (<0.7 Å); this is a physically impossible clash.',
    'CLASH_LT_0P7A',
  ],
  [
    'Short contact Si1–O1: 1.201 Å (<0.8× sum of covalent radii 1.352 Å).',
    'SHORT_CONTACT',
  ],
  [
    'Chemical formula absent from the CIF; derived occupancy-weighted contents have non-integer stoichiometry (disorder or partial occupancy).',
    'FORMULA_DERIVED_NONINTEGER',
  ],
]

describe('classifyMessage', () => {
  for (const [message, code] of CASES) {
    it(`maps ${code}`, () => {
      expect(classifyMessage(message)).toBe(code)
    })
  }

  it('returns UNCLASSIFIED for a message it does not recognise', () => {
    expect(classifyMessage('Something nobody has ever emitted.')).toBe(UNCLASSIFIED)
  })

  it('does not confuse the 2% density warning with the 5% density error', () => {
    const warn = 'Density from Z×formula (2.650 g/cm³) differs from the reported density (2.580 g/cm³) by 2.7%.'
    const err =
      'Density from Z×formula (2.650 g/cm³) differs from the reported density (2.200 g/cm³) by 20.5% (>5%).'
    expect(classifyMessage(warn)).toBe('DENSITY_REL_GT_2PCT')
    expect(classifyMessage(err)).toBe('DENSITY_REL_GT_5PCT')
  })

  it('does not confuse a partial-occupancy site warning with the located-contents density warning', () => {
    expect(classifyMessage('Site "K1" has partial occupancy (0.5); rendered at full sphere size.')).toBe(
      'PARTIAL_OCCUPANCY',
    )
    expect(
      classifyMessage(
        'Density from the located cell contents (2.410 g/cm³) differs from Z×formula (2.650 g/cm³) by 9.1%; atoms may be missing or partially occupied.',
      ),
    ).toBe('DENSITY_CONTENTS_MISMATCH')
  })
})

describe('every message the parser and validator emit is classified', () => {
  const dir = join(__dirname, '__fixtures__/cif')
  const files = [
    ...readdirSync(dir).filter((f) => f.endsWith('.cif')),
    ...readdirSync(join(dir, 'synthetic')).map((f) => `synthetic/${f}`),
  ]

  it('covers the whole regression corpus', () => {
    expect(files.length).toBe(25)
  })

  const unclassified: string[] = []
  const seen = new Set<string>()
  for (const file of files) {
    const report = parseCif(readFileSync(join(dir, file), 'utf8'), file).report
    for (const message of [...report.errors, ...report.warnings, ...report.info]) {
      seen.add(message)
      if (classifyMessage(message) === UNCLASSIFIED) unclassified.push(`${file}: ${message}`)
    }
  }

  it('leaves no corpus message UNCLASSIFIED', () => {
    expect(unclassified).toEqual([])
  })

  it('actually exercised a non-trivial number of distinct messages', () => {
    expect(seen.size).toBeGreaterThan(20)
  })
})