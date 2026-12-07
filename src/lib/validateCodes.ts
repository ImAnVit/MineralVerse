// Stable rule identifiers for the messages the CIF pipeline already emits.
// Classification is additive: the validator remains the single source of truth
// for which findings exist and what they say, and no message string is altered.
// Patterns are anchored on the literal prose around each interpolation, so a
// reworded message falls through to UNCLASSIFIED and is caught by the corpus
// exhaustiveness test rather than silently losing its identifier.
export const UNCLASSIFIED = 'UNCLASSIFIED'

const RULES: [code: string, pattern: RegExp][] = [
  ['CIF_TOKENIZE_FAILED', /^The file could not be tokenized as CIF\.$/],
  ['CIF_NO_DATA_BLOCK', /^No data_ block found — this does not appear to be a CIF file\.$/],
  ['CELL_LENGTHS_MISSING', /^Missing or invalid unit-cell lengths \(_cell_length_a\/b\/c\)\.$/],
  ['CELL_LENGTHS_NONPOSITIVE', /^Unit-cell lengths must be positive\.$/],
  ['CELL_ANGLE_OUT_OF_RANGE', /^Cell angle (?:alpha|beta|gamma) must be between 0 and 180°\.$/],
  [
    'SYMOP_UNSUPPORTED',
    /^Unsupported symmetry operation ".*" \(only linear ±x\/±y\/±z terms with rational translations are supported\)\.$/,
  ],
  ['SYMOP_GENERATED_UNPARSEABLE', /^Generated symmetry operation ".*" for .* could not be parsed\.$/],
  [
    'SG_UNRESOLVED',
    /^Space group could not be resolved and no symmetry operations were provided; symmetry expansion is not possible \(refusing to assume P1\)\.$/,
  ],
  ['ATOM_SITES_MISSING', /^No atom sites found \(_atom_site_label \/ _atom_site_fract_x\/y\/z\)\.$/],
  ['ELEMENT_UNKNOWN', /^Unknown element symbol at site ".*" \(.*\)\.$/],
  ['FRACT_COORDS_INVALID', /^Invalid fractional coordinates at site ".*"\.$/],
  ['OCCUPANCY_INVALID', /^Invalid occupancy \(.*\) at site ".*"\.$/],
  ['EXPANSION_EMPTY', /^Symmetry expansion produced no atoms\.$/],
  ['CELL_DIMENSION_LARGE', /^Unusually large cell dimension \(> 1000 Å\) — verify the file\.$/],
  [
    'SG_NUMBER_MISSING',
    /^Space group number not provided; crystal system inferred from the Hermann–Mauguin symbol\.$/,
  ],
  ['PARTIAL_OCCUPANCY', /^Site ".*" has partial occupancy \(.*\); rendered at full sphere size\.$/],
  ['MULTIPLICITY_MISMATCH', /^Site ".*": declared multiplicity .* differs from expanded count \d+\.$/],
  ['LARGE_CELL', /^Large unit cell \(\d+ atoms\); rendering may be slow\.$/],
  [
    'CELL_VOLUME_MISMATCH',
    /^Reported cell volume \(.* Å³\) differs from the value computed from cell parameters \(.* Å³\)\.$/,
  ],
  ['MULTIPLE_DATA_BLOCKS', /^File contains \d+ data blocks; the first \(.*\) was used\.$/],
  [
    'SG_NUMBER_FROM_CELL_SETTING',
    /^Crystal system taken from _symmetry_cell_setting; International Tables number not provided\.$/,
  ],
  ['SYMOP_APPLIED', /^\d+ symmetry operations? applied\.$/],
  ['SYMOP_GENERATED', /^No symmetry operations in the CIF; generated \d+ from .* \(Hall .*\)\.$/],
  ['ELEMENT_DERIVED_FROM_LABEL', /^Element for site ".*" derived from its label\.$/],
  [
    'DUPLICATE_ATOMS_MERGED',
    /^Merged \d+ duplicate atom position\(s\) reproduced across symmetry-equivalent sites\.$/,
  ],
  ['CELL_CONTENTS_SUMMARY', /^Asymmetric unit: \d+ site\(s\) → \d+ atoms in the unit cell\.$/],
  [
    'COMPOSITION_SKIPPED',
    /^Z or chemical formula not provided; cell-content composition check skipped\.$/,
  ],
  ['FORMULA_UNPARSEABLE', /^Chemical formula ".*" could not be parsed; composition check skipped\.$/],
  [
    'CELL_CONTENTS_MISMATCH',
    /^Cell contents for .* \(.*\) disagree with Z×formula \(.*\); difference .* \(.*%\)\.$/,
  ],
  [
    'H_UNLOCATED',
    /^Hydrogen appears in the chemical formula but no H sites were located; hydrogen positions are unrefined\.$/,
  ],
  [
    'DENSITY_REL_GT_5PCT',
    /^Density from Z×formula \(.* g\/cm³\) differs from the reported density \(.* g\/cm³\) by .*% \(>5%\)\.$/,
  ],
  [
    'DENSITY_REL_GT_2PCT',
    /^Density from Z×formula \(.* g\/cm³\) differs from the reported density \(.* g\/cm³\) by .*%\.$/,
  ],
  ['DENSITY_SKIPPED', /^No reported density; density cross-check skipped\.$/],
  [
    'DENSITY_CONTENTS_MISMATCH',
    /^Density from the located cell contents \(.* g\/cm³\) differs from Z×formula \(.* g\/cm³\) by .*%; atoms may be missing or partially occupied\.$/,
  ],
  [
    'SYMOP_NO_IDENTITY',
    /^Symmetry operations do not include the identity \(x,y,z\); the set is not a valid space group\.$/,
  ],
  [
    'SYMOP_NOT_CLOSED',
    /^Symmetry operations are not closed under composition; the set is incomplete or inconsistent\.$/,
  ],
  [
    'SYMOP_COUNT_INVALID',
    /^Symmetry operation count \(\d+\) is not valid for space group \d+ \(.* expects .*\)\.$/,
  ],
  [
    'SG_HM_NUMBER_CONFLICT',
    /^Hermann–Mauguin symbol ".*" resolves to space group \d+, but the declared International Tables number is \d+\.$/,
  ],
  [
    'CLASH_LT_0P7A',
    /^Atoms .* and .* are .* Å apart \(<0\.7 Å\); this is a physically impossible clash\.$/,
  ],
  ['SHORT_CONTACT', /^Short contact .*–.*: .* Å \(<0\.8× sum of covalent radii .* Å\)\.$/],
  [
    'FORMULA_DERIVED_NONINTEGER',
    /^Chemical formula absent from the CIF; derived occupancy-weighted contents have non-integer stoichiometry \(disorder or partial occupancy\)\.$/,
  ],
]

export function classifyMessage(message: string): string {
  for (const [code, pattern] of RULES) {
    if (pattern.test(message)) return code
  }
  return UNCLASSIFIED
}