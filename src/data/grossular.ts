import type { GeologyInfo, MineralProperties, Provenance } from '../types/mineral'

// Every reported value below comes from the Handbook of Mineralogy grossular
// entry (©2001 Mineral Data Publishing, version 1.2). The bundled structure is
// the separate Meagher (1975) 25 °C determination (COD 9000439) and its numbers
// are never mixed into this block: the handbook cell (a = 11.851 Å) and its
// D(meas.) / D(calc.) 3.594 are kept apart from the CIF cell (a = 11.846 Å) and
// its diffraction density 3.600.
const HOM = (detail?: string): Provenance => ({
  kind: 'literature',
  source: 'Handbook of Mineralogy',
  referenceId: 'hom-grossular',
  detail,
})

const NOT_REPORTED = 'Not reported in the Handbook of Mineralogy grossular entry.'

// An absence claim still records which source was consulted and found silent.
const SILENT = (detail: string): Provenance => ({
  kind: 'unknown',
  source: 'Handbook of Mineralogy',
  referenceId: 'hom-grossular',
  detail,
})

export const GROSSULAR_PROPERTIES: MineralProperties = {
  hardness: {
    label: 'Hardness (Mohs)',
    value: '6.5–7',
    provenance: HOM('Hardness = 6.5–7.'),
  },
  density: {
    label: 'Density',
    value: '3.594 g/cm³ (measured); 3.594 g/cm³ (calculated)',
    provenance: HOM('D(meas.) = 3.594; D(calc.) = 3.594.'),
    note: 'These are handbook values, not values from the bundled determination. COD 9000439 reports a diffraction density of 3.600 g/cm³ for its own cell (a = 11.846 Å) and the app recomputes 3.5997 g/cm³ from Z = 8 and ideal Ca3Al2Si3O12. Five quantities are kept apart: the handbook measured 3.594, the handbook calculated 3.594, the Meagher (1975) calculated 3.62 for the analysed natural composition, the CIF diffraction 3.600 and the app-derived 3.5997. The handbook cell (a = 11.851 Å, Ia3d, Z = 8) is a different determination and is never substituted for this refinement. The handbook chemistry is a natural sample from Georgetown, Placer Co., California, (Ca3.00Fe2+0.02)Σ3.02(Al1.92Fe3+0.05)Σ1.97(Si2.97Al0.03)Σ3.00O12, not ideal Ca3Al2Si3O12, and is not the composition of this record.',
  },
  luster: { label: 'Luster', value: 'Vitreous to resinous', provenance: HOM() },
  streak: { label: 'Streak', value: 'White', provenance: HOM() },
  fracture: { label: 'Fracture', value: 'Uneven to conchoidal', provenance: HOM() },
  cleavage: {
    label: 'Cleavage',
    value: 'No cleavage reported; parting on {110} rarely observed',
    provenance: HOM('No cleavage is listed; parting on {110} is rarely observed.'),
    note: 'The {110} braces were recovered from the PDF legacy font encoding; the extracted text renders them as f110g. The entry reports a parting, not a cleavage.',
  },
  tenacity: { label: 'Tenacity', value: 'Brittle', provenance: HOM() },
  diaphaneity: {
    label: 'Diaphaneity',
    value: 'Transparent to opaque',
    provenance: HOM(),
  },
  piezoelectric: {
    label: 'Piezoelectricity',
    value: NOT_REPORTED,
    provenance: SILENT(
      'The handbook grossular entry does not report piezoelectricity. No value is inferred from the centrosymmetric space group Ia3d (point group 4/m 3 2/m).',
    ),
  },
  meltingPoint: {
    label: 'Melting point',
    value: NOT_REPORTED,
    provenance: SILENT('The handbook grossular entry does not report a melting point.'),
  },
  phaseTransition: {
    label: 'Phase transition',
    value: NOT_REPORTED,
    provenance: SILENT(
      'The handbook grossular entry does not report a phase transition. Its three series (with andradite, with hibschite and katoite, and with uvarovite) are compositional series, not polymorphic transitions.',
    ),
  },
  optical: [
    {
      label: 'Optical class',
      value: 'Isotropic; weak strain birefringence',
      provenance: HOM(),
      note: 'The entry reports a weak strain birefringence for the normally isotropic cubic mineral; no birefringence value or sign is stated and none is derived.',
    },
    {
      label: 'Refractive index n',
      value: '1.734',
      provenance: HOM(),
    },
    {
      label: 'Color',
      value:
        'Yellow-green, pale to dark green; golden yellow, pink, red, orange, brownish red, yellowish brown; colorless, white, gray, black; may be sectored; colorless in thin section',
      provenance: HOM(),
    },
    {
      label: 'Fluorescence',
      value: 'Weak golden yellow under long-wave or short-wave ultraviolet light',
      provenance: HOM(),
      note: 'The PDF legacy font encoding renders the opening word of this line as "May M-0uoresce"; it reads "May fluoresce weak golden yellow under LW or SW UV" and is transcribed as reported.',
    },
  ],
  // The handbook grossular entry asserts no oxidation states and describes no
  // bonding, so both are left empty/unknown rather than inferred from the
  // structure.
  oxidationStates: [],
  bonding: {
    text: NOT_REPORTED,
    provenance: SILENT(
      'The handbook grossular entry does not describe bonding. The structure panel shows the SiO4 tetrahedra, AlO6 octahedra and CaO8 dodecahedra reported by the CIF; none of them is a bond-order or bond-valence analysis.',
    ),
  },
}

export const GROSSULAR_GEOLOGY: GeologyInfo = {
  occurrence: [
    {
      title: 'Metamorphic',
      text: 'In contact and regionally metamorphosed calcareous rocks, or rocks that have undergone calcium metasomatism.',
    },
    {
      title: 'Other settings',
      text: 'In some schists and serpentinites.',
    },
    {
      title: 'Crystal habit',
      text: 'Commonly in dodecahedra or trapezohedra, up to 15 cm, with striated faces. Also granular, compact, and massive.',
    },
    {
      title: 'Associated minerals',
      text: 'Calcite, dolomite, epidote, clinozoisite, wollastonite, scapolite, vesuvianite, diopside, tremolite, quartz.',
    },
  ],
  formation:
    'In contact and regionally metamorphosed calcareous rocks, or rocks that have undergone calcium metasomatism, and in some schists and serpentinites. A member of the garnet group, forming three series: with andradite; with hibschite and katoite; and with uvarovite.',
  stabilityNote: {
    label: 'Stability field',
    value: NOT_REPORTED,
    provenance: SILENT(
      'The handbook grossular entry does not report a stability field or phase relations for the grossular end-member.',
    ),
  },
  // Andradite, hibschite, katoite and uvarovite are compositional series members
  // (different formulae), not polymorphs of Ca3Al2Si3O12, so none is listed here.
  polymorphs: [],
  // The handbook grossular entry has no varieties section and reports no uses,
  // so nothing is curated here without a further primary source. Gem trade
  // names (e.g. tsavorite) are not used by the entry and are not asserted.
  varieties: [],
  uses: [],
  localities: [
    {
      name: 'Chernyshevsk, confluence of the Vilyui and Akhtaragda Rivers, Yakutia, Russia',
      note: '',
    },
    { name: 'Ala Valley, Piedmont, Italy', note: '' },
    { name: 'Zillertal, Tirol, Austria', note: '' },
    { name: 'Ocna de Fier, Romania', note: '' },
    { name: 'Jeffrey mine, Asbestos, Quebec, Canada', note: '' },
    { name: 'Standish, Cumberland Co., Maine, USA', note: '' },
    { name: 'Belvidere Mountain quarries, Lowell, Orleans Co., Vermont, USA', note: '' },
    { name: 'Crestmore, Riverside Co., California, USA', note: '' },
    { name: 'Old Cosumnes copper mine, El Dorado Co., California, USA', note: '' },
    {
      name: 'San Carlos mine, Mazourka Canyon, Inyo Range, Inyo Co., California, USA',
      note: '',
    },
    { name: 'Santa Rosa, Sonoma Co., California, USA', note: '' },
    { name: 'Vesper Peak, Sultan basin, Snohomish Co., Washington, USA', note: '' },
    { name: 'Xalostoc and Morelos, Chihuahua, Mexico', note: 'Large crystals.' },
    {
      name: 'Sierra de la Cruces, near Lake Jaco, Coahuila, Mexico',
      note: 'Large crystals.',
    },
    {
      name: 'Merelani Hills, southeast of Arusha, Tanzania',
      note: 'Gems.',
    },
    { name: 'Taita Hills, near Voi, Kenya', note: '' },
    {
      name: 'Georgetown, Placer Co., California, USA',
      note: 'Source of the handbook X-ray powder pattern (ICDD 26-292) and of the handbook chemical analysis; that analysis is a natural, slightly Fe-bearing sample, not the composition of this record.',
    },
  ],
  provenance: HOM(
    'Occurrence, series relations and distribution as reported by the handbook grossular entry. That entry has no varieties section and reports no uses, stability field or phase-transition conditions, so those are left empty or unknown. Its chemical analysis is a natural sample from Georgetown, Placer Co., California, recorded as a locality note rather than as the composition of this record. The specimen of the bundled Meagher (1975) refinement is not described here: that is a separate determination, and its sample information is carried on the structure provenance instead. The legacy font glyphs were recovered from the PDF content stream and its embedded font encoding: the {110} braces (rendered f110g), the hardness en dash (rendered {) and the "May fluoresce" wording.',
  ),
}

export const GROSSULAR_ACCENT = '#22c55e'
