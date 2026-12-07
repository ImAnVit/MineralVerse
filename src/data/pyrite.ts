import type { GeologyInfo, MineralProperties, Provenance } from '../types/mineral'

// Every reported value below comes from the Handbook of Mineralogy pyrite entry
// (©2001–2005 Mineral Data Publishing, version 1). The bundled structure is the
// separate McDougall et al. (2022) Rietveld refinement of a five-minute-milled
// Thackaringa concentrate, and its numbers are never mixed into this block: the
// handbook cell a = 5.4179 Å and the refined cell a = 5.419730(29) Å are kept
// apart, as are the four densities of different meaning.
const HOM = (detail?: string): Provenance => ({
  kind: 'literature',
  source: 'Handbook of Mineralogy',
  referenceId: 'hom-pyrite',
  detail,
})

const NOT_REPORTED = 'Not reported in the Handbook of Mineralogy pyrite entry.'

// An absence claim still records which source was consulted and found silent.
const SILENT = (detail: string): Provenance => ({
  kind: 'unknown',
  source: 'Handbook of Mineralogy',
  referenceId: 'hom-pyrite',
  detail,
})

export const PYRITE_PROPERTIES: MineralProperties = {
  hardness: {
    label: 'Hardness (Mohs)',
    value: '6–6.5',
    provenance: HOM(),
    note: 'VHN = 1505–1520 (100 g load).',
  },
  density: {
    label: 'Density',
    value: '5.018 g/cm³ (measured); 5.013 g/cm³ (calculated)',
    provenance: HOM('D(meas.) = 5.018; D(calc.) = 5.013 for ideal FeS2.'),
    note: 'These are handbook values, not values from the bundled determination. Four quantities are kept apart: the handbook measured 5.018, the handbook calculated 5.013, the CIF diffraction density 5.0054 reported for the refined cell (a = 5.419730(29) Å), and the app-derived 5.00531 recomputed from Z = 4, M = 119.965 g/mol and V = 159.1963 Å³. The handbook cell a = 5.4179 Å is a different determination and is not substituted for the refinement. The handbook D(calc.) 5.013 is also inconsistent with its own quoted cell: 5.013 g/cm³ for Z = 4 FeS2 implies a = 5.41696 Å, not 5.4179 Å. That inconsistency is disclosed rather than resolved, and neither handbook density is presented as a measurement of this sample.',
  },
  luster: { label: 'Luster', value: 'Metallic; splendent', provenance: HOM() },
  streak: { label: 'Streak', value: 'Greenish black to brownish black', provenance: HOM() },
  fracture: { label: 'Fracture', value: 'Conchoidal to uneven', provenance: HOM() },
  cleavage: {
    label: 'Cleavage',
    value: '{001}, indistinct; partings on {011} and {111}, indistinct',
    provenance: HOM(),
    note: 'The braces around the Miller indices were recovered from the PDF content stream and its embedded legacy font encoding (T1_3 codes 102 and 103).',
  },
  tenacity: { label: 'Tenacity', value: 'Brittle', provenance: HOM() },
  diaphaneity: { label: 'Diaphaneity', value: 'Opaque', provenance: HOM() },
  piezoelectric: {
    label: 'Piezoelectricity',
    value: NOT_REPORTED,
    provenance: SILENT(
      'The handbook pyrite entry does not report piezoelectricity. No value is inferred from the centrosymmetric point group 2/m 3̄.',
    ),
  },
  meltingPoint: {
    label: 'Melting point',
    value: NOT_REPORTED,
    provenance: SILENT('The handbook pyrite entry does not report a melting point.'),
  },
  phaseTransition: {
    label: 'Phase transition',
    value: NOT_REPORTED,
    provenance: SILENT(
      'The handbook pyrite entry does not report a phase transition. Dimorphism with marcasite is a polymorph relation, not a reported transition condition.',
    ),
  },
  // Pyrite is opaque, so the entry reports reflected-light optics only. There are
  // no refractive indices, birefringence, dispersion, 2V, pleochroism, absorption
  // or optical character to curate, and none is derived.
  optical: [
    {
      label: 'Color',
      value: 'Pale brass-yellow, tarnishes darker and iridescent; in polished section creamy white',
      provenance: HOM(),
    },
    {
      label: 'Anisotropism',
      value: 'Rarely',
      provenance: HOM(),
    },
    {
      label: 'Reflectance R',
      value:
        '(400) 38.2, (420) 40.5, (440) 42.8, (460) 45.5, (480) 48.5, (500) 51.0, (520) 52.6, (540) 53.8, (560) 54.6, (580) 55.0, (600) 55.2, (620) 55.5, (640) 56.0, (660) 56.4, (680) 56.8, (700) 57.0',
      provenance: HOM(),
      note: 'Transcribed verbatim at each of the sixteen listed wavelengths, in nm. The handbook tabulates this series as reflectance R (%); it states no measurement condition, so none is added. All sixteen values were read from the PDF content stream as well as the text layer.',
    },
  ],
  // The formal Fe²⁺(S₂)²⁻ assignment is contested bookkeeping for the persulfide
  // dumbbell, not a measured charge, so no oxidation state is asserted.
  oxidationStates: [],
  bonding: {
    text: NOT_REPORTED,
    provenance: SILENT(
      'The handbook pyrite entry does not describe bonding. The structure panel shows the atomic arrangement reported by the CIF, including the S–S dumbbell.',
    ),
  },
}

export const PYRITE_GEOLOGY: GeologyInfo = {
  occurrence: [
    {
      title: 'Hydrothermal and magmatic',
      text: 'Formed under a wide variety of conditions. In hydrothermal veins as very large bodies, as magmatic segregations, as an accessory mineral in igneous rocks, in pegmatites.',
    },
    {
      title: 'Metamorphic',
      text: 'In contact metamorphic deposits, also in metamorphic rocks.',
    },
    {
      title: 'Sedimentary',
      text: 'As diagenetic replacements in sedimentary rocks.',
    },
    {
      title: 'Crystal habit',
      text: 'Typically cubic, pyritohedral, octahedral, and combinations of these and other forms, to 25 cm or more. Striated conforming to pyritohedral symmetry; may be elongated to acicular. Commonly granular, globular, framboidal, stalactitic.',
    },
    {
      title: 'Twinning',
      text: 'Twin axis [001] and twin plane {011}, penetration and contact twins.',
    },
    {
      title: 'Associated minerals',
      text: 'Pyrrhotite, marcasite, galena, sphalerite, arsenopyrite, chalcopyrite, many other sulfides and sulfosalts, hematite, fluorite, quartz, barite, calcite.',
    },
  ],
  formation:
    'The most abundant and widespread sulfide, formed under a wide variety of conditions: in hydrothermal veins as very large bodies, as magmatic segregations, as an accessory mineral in igneous rocks and in pegmatites, in contact metamorphic deposits and other metamorphic rocks, and as diagenetic replacements in sedimentary rocks. Dimorphous with marcasite (FeS2); forms a series with cattierite (CoS2), which is a distinct species and not an FeS2 polymorph. Pyrite group.',
  stabilityNote: {
    label: 'Stability field',
    value: NOT_REPORTED,
    provenance: SILENT(
      'The handbook pyrite entry reports dimorphism with marcasite and a series with cattierite, but no stability field or transition conditions.',
    ),
  },
  polymorphs: [
    {
      name: 'Marcasite',
      formula: 'FeS2',
      stability: 'FeS2 dimorph; stability field not reported in the handbook pyrite entry.',
    },
  ],
  // The handbook pyrite entry has no varieties section and reports no uses, so
  // both lists stay empty rather than being filled from another source.
  varieties: [],
  uses: [],
  localities: [
    { name: 'Rio Marina, on Elba, Italy', note: '' },
    { name: 'Traversella, Piedmont, Italy', note: '' },
    {
      name: 'Ambasaguas and Navajun, Logroño Province, Spain',
      note: 'Sculptural groups of crystals. Navajun is printed without an accent in the source; the standard Spanish form is Navajún.',
    },
    { name: 'Aktchitao, Kazakhstan', note: '' },
    { name: 'Ibex mine, Leadville, Lake Co., Colorado, USA', note: '' },
    { name: 'Sparta, Randolph Co., Illinois, USA', note: 'As "suns".' },
    {
      name: 'Santo Niño mine, near Duquesne, Santa Cruz Co., Arizona, USA',
      note: 'Very large crystals.',
    },
    { name: 'French Creek mines, Chester Co., Pennsylvania, USA', note: '' },
    { name: 'Carleton talc mine, Chester, Windsor Co., Vermont, USA', note: '' },
    { name: 'Butte, Silver Bow Co., Montana, USA', note: '' },
    { name: 'Spruce claim, King Co., Washington, USA', note: '' },
    { name: 'Buick mine, Bixby, Iron Co., Missouri, USA', note: 'As "bars".' },
    { name: 'Quiruvilca mine, La Libertad, Peru', note: 'Exceptional crystals.' },
    { name: 'Huanzala, Huanaco, Peru', note: '' },
  ],
  provenance: HOM(
    'Occurrence, association, habit, twinning and distribution as reported by the handbook pyrite entry, which prefaces its locality list with "The most abundant and widespread sulfide. Only a few localities for large or fine crystals can be mentioned." That entry has no varieties section and reports no uses, stability field or phase-transition conditions, so those are left empty or unknown. Its four chemical analyses are specimen analyses from Elba, Mill Close mine (Derbyshire) and Gladhammar, plus the ideal FeS2 composition; the Ni- and Co-bearing specimens are not the composition of this record and none is curated as one. Its powder pattern is labelled synthetic and has no schema slot, so it is not curated. The Logroño and Santo Niño diacritics were recovered from the PDF content stream, which encodes the tilde as a separate glyph; Navajun is transcribed as printed, without the accent the standard Spanish form carries.',
  ),
}

export const PYRITE_ACCENT = '#eab308'