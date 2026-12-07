import type { GeologyInfo, MineralProperties, Provenance } from '../types/mineral'

// Every reported value below comes from the Handbook of Mineralogy forsterite
// entry (©2001 Mineral Data Publishing, version 1.2). The bundled structure is
// the separate Smyth & Hazen (1973) 25 °C synthetic-forsterite determination
// (COD 9000319) and its numbers are never mixed into this block: the handbook
// D(calc.) 3.271 and the CIF diffraction density 3.219 are kept apart, as are
// the handbook "synthetic" cell (a = 4.7540 Å) and the single refined cell
// (a = 4.756 Å).
const HOM = (detail?: string): Provenance => ({
  kind: 'literature',
  source: 'Handbook of Mineralogy',
  referenceId: 'hom-forsterite',
  detail,
})

const NOT_REPORTED = 'Not reported in the Handbook of Mineralogy forsterite entry.'

// An absence claim still records which source was consulted and found silent.
const SILENT = (detail: string): Provenance => ({
  kind: 'unknown',
  source: 'Handbook of Mineralogy',
  referenceId: 'hom-forsterite',
  detail,
})

export const FORSTERITE_PROPERTIES: MineralProperties = {
  hardness: {
    label: 'Hardness (Mohs)',
    value: '7',
    provenance: HOM(),
  },
  density: {
    label: 'Density',
    value: '3.275 g/cm³ (measured); 3.271 g/cm³ (calculated)',
    provenance: HOM('D(meas.) = 3.275; D(calc.) = 3.271.'),
    note: 'These are handbook values, not values from the bundled determination. COD 9000319 reports a diffraction density of 3.219 g/cm³ for its own cell (a = 4.756 Å, b = 10.207 Å, c = 5.980 Å), and the app recomputes 3.2191 g/cm³ from Z = 4 and Mg2SiO4. Four quantities are kept apart: the handbook measured 3.275, the handbook calculated 3.271, the CIF diffraction 3.219 and the app-derived 3.2191. The handbook cell (a = 4.7540 Å, b = 10.1971 Å, c = 5.9806 Å) is labelled "synthetic" and is not this refinement. The handbook D(calc.) 3.271 is inconsistent with ideal Mg2SiO4 and that cell volume (289.92 Å³ gives 3.223 g/cm³); the entry’s chemical analysis is an Fe-bearing natural sample from Mogok, Myanmar, not ideal Mg2SiO4. The measured 3.275 is a handbook measurement, not a measurement of this synthetic sample.',
  },
  luster: { label: 'Luster', value: 'Vitreous', provenance: HOM() },
  streak: { label: 'Streak', value: 'White', provenance: HOM() },
  fracture: { label: 'Fracture', value: 'Conchoidal', provenance: HOM() },
  cleavage: {
    label: 'Cleavage',
    value: '{010}, {100}, imperfect',
    provenance: HOM(),
    note: 'The {010} and {100} braces were recovered from the PDF legacy font encoding; the extracted text renders them as f and g.',
  },
  tenacity: { label: 'Tenacity', value: 'Brittle', provenance: HOM() },
  diaphaneity: {
    label: 'Diaphaneity',
    value: 'Transparent to translucent',
    provenance: HOM(),
  },
  piezoelectric: {
    label: 'Piezoelectricity',
    value: NOT_REPORTED,
    provenance: SILENT(
      'The handbook forsterite entry does not report piezoelectricity. No value is inferred from the centrosymmetric point group 2/m 2/m 2/m.',
    ),
  },
  meltingPoint: {
    label: 'Melting point',
    value: NOT_REPORTED,
    provenance: SILENT('The handbook forsterite entry does not report a melting point.'),
  },
  phaseTransition: {
    label: 'Phase transition',
    value: NOT_REPORTED,
    provenance: SILENT(
      'The handbook forsterite entry does not report a phase transition. Trimorphism with ringwoodite and wadsleyite is a polymorph relation, not a reported transition condition.',
    ),
  },
  optical: [
    {
      label: 'Optical character',
      value: 'Biaxial (+)',
      provenance: HOM(),
    },
    {
      label: 'Refractive index nα',
      value: '1.635',
      provenance: HOM(),
    },
    {
      label: 'Refractive index nβ',
      value: '1.651',
      provenance: HOM(),
    },
    {
      label: 'Refractive index nγ',
      value: '1.670',
      provenance: HOM(),
    },
    {
      label: '2V (measured)',
      value: '82°',
      provenance: HOM(),
      note: 'The α, β, γ symbols and the degree sign were recovered from the PDF legacy font encoding (the extracted text renders them as replacement glyphs). The indices 1.635 < 1.651 < 1.670 are assigned to α, β, γ in ascending order for a biaxial (+) mineral. The entry states no birefringence, so none is derived.',
    },
    {
      label: 'Orientation',
      value: 'X = b; Y = c; Z = a',
      provenance: HOM(),
    },
    {
      label: 'Dispersion',
      value: 'r > v',
      provenance: HOM(),
    },
    {
      label: 'Color',
      value: 'Green, yellowish, lemon-yellow, white, grayish, blue-gray; colorless in thin section',
      provenance: HOM(),
    },
  ],
  // The handbook forsterite entry asserts no oxidation states and describes no
  // bonding, so both are left empty/unknown rather than inferred from the
  // structure (the quartz encyclopedic exception is not followed here).
  oxidationStates: [],
  bonding: {
    text: NOT_REPORTED,
    provenance: SILENT(
      'The handbook forsterite entry does not describe bonding. The structure panel shows the isolated SiO4 tetrahedra and MgO6 octahedra reported by the CIF; neither is a bond-order or bond-valence analysis.',
    ),
  },
}

export const FORSTERITE_GEOLOGY: GeologyInfo = {
  occurrence: [
    {
      title: 'Igneous',
      text: 'In mafic and ultramafic igneous rocks.',
    },
    {
      title: 'Metamorphic',
      text: 'In thermally metamorphosed impure dolomitic limestones.',
    },
    {
      title: 'Crystal habit',
      text: 'In euhedral or subhedral crystals, typically thick, with striations parallel to elongation, with wedge-shaped terminations, to 17 cm. Commonly granular or compact massive. Twinning on {100}, {011}, {012}.',
    },
    {
      title: 'Associated minerals',
      text: 'Enstatite, plagioclase, phlogopite, magnetite, chromite, antigorite, dolomite, brucite, diopside, corundum, amphiboles, calcite, spinel, augite.',
    },
  ],
  formation:
    'In mafic and ultramafic igneous rocks and thermally metamorphosed impure dolomitic limestones. A member of the olivine group, trimorphous with ringwoodite and wadsleyite, and forming two solid-solution series, with fayalite and with tephroite.',
  stabilityNote: {
    label: 'Stability field',
    value: NOT_REPORTED,
    provenance: SILENT('The handbook forsterite entry does not report a stability field or phase relations.'),
  },
  polymorphs: [
    {
      name: 'Ringwoodite',
      formula: 'Mg2SiO4',
      stability: 'Mg2SiO4 trimorph; stability field not reported in the handbook forsterite entry.',
    },
    {
      name: 'Wadsleyite',
      formula: 'Mg2SiO4',
      stability: 'Mg2SiO4 trimorph; stability field not reported in the handbook forsterite entry.',
    },
  ],
  // The handbook forsterite entry has no varieties section and reports no uses,
  // so nothing is curated here without a further primary source. Fayalite and
  // tephroite are solid-solution series members (different composition), not
  // polymorphs, and are recorded in the formation text rather than here.
  varieties: [],
  uses: [],
  localities: [
    { name: 'Monte Somma and Vesuvius, Campania, Italy', note: '' },
    { name: 'Ojamo, Lohja, Finland', note: 'Source of the handbook X-ray powder pattern (ICDD 7-74).' },
    { name: 'Møre og Ramsdel, Norway', note: '' },
    { name: 'Kovdor massif, Kola Peninsula, Russia', note: 'Large crystals.' },
    { name: 'Zlatoust and Mt. Itkul, Ural Mountains, Russia', note: '' },
    { name: 'Forstberg, Eifel district, Germany', note: '' },
    { name: 'Peridot Mesa, Gila Co., Arizona, USA', note: 'Four km southwest of San Carlos.' },
    { name: 'Buell Park, Apache Co., Arizona, USA', note: '' },
    {
      name: 'Mogok district and Pyaung Gaung, Myanmar (Burma)',
      note: 'Mogok is the source of the handbook chemical analysis (SiO2 41.72, FeO 1.11, MgO 57.83, total 100.66): an Fe-bearing natural sample, (Mg2.02Fe0.02)Σ2.04Si0.98O4, not ideal Mg2SiO4 and not the composition of this record.',
    },
    {
      name: 'Sapat, Northwest Frontier Province, Pakistan',
      note: '24 km northeast of Naran; exceptional gemmy crystals.',
    },
    { name: 'Kingiti, Mpapwa, Tanzania', note: '' },
    {
      name: 'Island of Zabargad (Zabirget or St. Johns), Red Sea, Egypt',
      note: 'Large gem crystals.',
    },
  ],
  provenance: HOM(
    'Occurrence, association and distribution as reported by the handbook forsterite entry. That entry has no varieties section and reports no uses, stability field or phase-transition conditions, so those are left empty or unknown. Its chemical analysis is an Fe-bearing natural sample from Mogok, Myanmar, recorded as a locality note rather than as the composition of this record. The legacy font glyphs were recovered from the PDF content stream and its embedded font encoding: the α/β/γ refractive-index symbols and the 2V degree sign, the {hkl} braces (rendered f/g), the parallel-to-elongation striation symbol, the Møre ø, the mafic/ultramafic fi ligature and the 1739–1806 en-dash.',
  ),
}

export const FORSTERITE_ACCENT = '#a3e635'