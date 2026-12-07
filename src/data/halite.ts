import type { GeologyInfo, MineralProperties, Provenance } from '../types/mineral'

// Every reported value below comes from the Handbook of Mineralogy halite entry
// (©2001-2005 Mineral Data Publishing, version 1). The bundled structure is a
// separate 32 kbar determination and its numbers are never mixed into this block.
const HOM = (detail?: string): Provenance => ({
  kind: 'literature',
  source: 'Handbook of Mineralogy',
  referenceId: 'hom-halite',
  detail,
})

const NOT_REPORTED = 'Not reported in the Handbook of Mineralogy halite entry.'

// An absence claim still records which source was consulted and found silent.
const SILENT = (detail: string): Provenance => ({
  kind: 'unknown',
  source: 'Handbook of Mineralogy',
  referenceId: 'hom-halite',
  detail,
})

export const HALITE_PROPERTIES: MineralProperties = {
  hardness: { label: 'Hardness (Mohs)', value: '2–2.5', provenance: HOM() },
  density: {
    label: 'Density',
    value: '2.168 g/cm³ (measured); 2.165 g/cm³ (calculated)',
    provenance: HOM('D(meas.) = 2.168 and D(calc.) = 2.165, both at ambient conditions.'),
    note: 'These are ambient-pressure handbook values. The bundled structure is a 32 kbar determination and reports a diffraction density of 2.394 g/cm³ for its compressed cell; the two densities are not interchangeable.',
  },
  luster: { label: 'Luster', value: 'Vitreous', provenance: HOM() },
  streak: { label: 'Streak', value: 'White', provenance: HOM() },
  fracture: { label: 'Fracture', value: 'Conchoidal', provenance: HOM() },
  cleavage: { label: 'Cleavage', value: '{001}, perfect', provenance: HOM() },
  tenacity: { label: 'Tenacity', value: 'Brittle', provenance: HOM() },
  diaphaneity: {
    label: 'Diaphaneity',
    value: 'Transparent',
    provenance: HOM(),
    note: 'Colorless to faintly tinted in thin section. Soluble in H2O, with a saline taste; rarely fluoresces red under SW UV.',
  },
  piezoelectric: {
    label: 'Piezoelectricity',
    value: NOT_REPORTED,
    provenance: SILENT('The handbook halite entry does not report piezoelectricity; no value is inferred from the crystal symmetry.'),
  },
  meltingPoint: {
    label: 'Melting point',
    value: NOT_REPORTED,
    provenance: SILENT('The handbook halite entry does not report a melting point.'),
  },
  phaseTransition: {
    label: 'Phase transition',
    value: NOT_REPORTED,
    provenance: SILENT('The handbook halite entry does not report a phase transition.'),
  },
  optical: [
    {
      label: 'Optical character',
      value: 'Isotropic; weakly anisotropic due to stress',
      provenance: HOM(),
    },
    { label: 'Refractive index n', value: '1.5443', provenance: HOM() },
    { label: 'Dispersion', value: 'Moderately strong', provenance: HOM() },
    {
      label: 'Color',
      value: 'Colorless or white when pure; gray, yellow, orange, pink, red, blue, purple',
      provenance: HOM(),
    },
  ],
  oxidationStates: [],
  bonding: {
    text: NOT_REPORTED,
    provenance: SILENT('The handbook halite entry does not describe bonding. The structure panel shows the atomic arrangement reported by the CIF.'),
  },
}

export const HALITE_GEOLOGY: GeologyInfo = {
  occurrence: [
    {
      title: 'Evaporite beds',
      text: 'Typically in sedimentary rocks of evaporite association, where it may form immense beds.',
    },
    {
      title: 'Volcanic and surface deposits',
      text: 'Also as volcanic sublimates, efflorescences and cave deposits.',
    },
    {
      title: 'Fluid inclusions',
      text: 'Crystals are common in multiphase fluid inclusions.',
    },
    {
      title: 'Metamorphic',
      text: 'May be included in other minerals as a product of intermediate-grade metamorphism.',
    },
    {
      title: 'Associated minerals',
      text: 'Sylvite, polyhalite, kieserite, carnallite, gypsum, anhydrite, dolomite.',
    },
  ],
  formation:
    'Typically in sedimentary rocks of evaporite association, where it may form immense beds; also as volcanic sublimates, efflorescences and cave deposits. Halite is soluble in H2O and has a saline taste, and rarely fluoresces red under SW UV.',
  stabilityNote: {
    label: 'Stability field',
    value: NOT_REPORTED,
    provenance: SILENT('The handbook halite entry does not report a stability field or phase relations.'),
  },
  polymorphs: [],
  varieties: [],
  uses: [],
  localities: [
    { name: 'Hallstadt, Salzburg, Austria', note: 'Well-studied deposit; also Hall, near Innsbruck, Tirol.' },
    { name: 'Bex, Vaud, Switzerland', note: 'Well-studied deposit.' },
    { name: 'Stassfurt-Leopoldshall, Saxony-Anhalt, Germany', note: '34 km south of Magdeburg.' },
    { name: 'Wieliczka and Bochnia, Poland', note: 'Deposits with large crystals; Wieliczka is in Galicia.' },
    { name: 'Girgenti and Racalmuto, Sicily, Italy', note: 'Well-studied deposits.' },
    { name: 'Salt Range, Punjab, India', note: 'Well-studied deposit.' },
    { name: 'Michigan Basin, USA', note: 'Underlies Ohio, Michigan and New York.' },
    { name: 'Gulf Coast, USA', note: 'Numerous salt domes.' },
    { name: 'Permian Basin, Texas and New Mexico, USA', note: 'Well-studied deposit.' },
    { name: 'Carlsbad potash district, Eddy Co., New Mexico, USA', note: 'Large crystals at the Potash Corporation of America mine.' },
  ],
  provenance: HOM(
    'Occurrence, association and distribution as reported by the handbook halite entry, which describes halite as of worldwide occurrence. Polymorphs, varieties, uses and a stability field are not reported and are left empty.',
  ),
}

export const HALITE_ACCENT = '#fca5a5'