import type { GeologyInfo, MineralProperties, Provenance } from '../types/mineral'

// Every reported value below comes from the Handbook of Mineralogy calcite entry
// (©2001-2005 Mineral Data Publishing, version 1). The bundled structure is a
// separate 24 °C determination and its numbers are never mixed into this block.
const HOM = (detail?: string): Provenance => ({
  kind: 'literature',
  source: 'Handbook of Mineralogy',
  referenceId: 'hom-calcite',
  detail,
})

const NOT_REPORTED = 'Not reported in the Handbook of Mineralogy calcite entry.'

// An absence claim still records which source was consulted and found silent.
const SILENT = (detail: string): Provenance => ({
  kind: 'unknown',
  source: 'Handbook of Mineralogy',
  referenceId: 'hom-calcite',
  detail,
})

export const CALCITE_PROPERTIES: MineralProperties = {
  hardness: { label: 'Hardness (Mohs)', value: '3', provenance: HOM() },
  density: {
    label: 'Density',
    value: '2.7102(2) g/cm³ (measured); 2.711 g/cm³ (calculated)',
    provenance: HOM('D(meas.) = 2.7102(2) and D(calc.) = 2.711, both ambient handbook values.'),
    note: 'These are ambient handbook values. The bundled structure is the Markgraf & Reeder 24 °C determination and reports a diffraction density of 2.713 g/cm³ for its own cell; from that cell the app computes 2.7126 g/cm³ with its own atomic masses. Four distinct quantities — none is interchangeable with another.',
  },
  luster: { label: 'Luster', value: 'Vitreous; pearly on cleavages and {0001}', provenance: HOM() },
  streak: { label: 'Streak', value: 'White', provenance: HOM() },
  fracture: { label: 'Fracture', value: 'Conchoidal', provenance: HOM() },
  cleavage: { label: 'Cleavage', value: '{1011}, perfect', provenance: HOM() },
  tenacity: { label: 'Tenacity', value: 'Brittle', provenance: HOM() },
  diaphaneity: {
    label: 'Diaphaneity',
    value: 'Transparent to opaque',
    provenance: HOM(),
    note: 'Colorless in transmitted light. May fluoresce red, blue, yellow and other colors under either SW or LW UV; phosphorescent, cathodoluminescent, thermoluminescent, rarely triboluminescent.',
  },
  piezoelectric: {
    label: 'Piezoelectricity',
    value: NOT_REPORTED,
    provenance: SILENT('The handbook calcite entry does not report piezoelectricity; no value is inferred from the centrosymmetric point group 3 2/m.'),
  },
  meltingPoint: {
    label: 'Melting point',
    value: NOT_REPORTED,
    provenance: SILENT('The handbook calcite entry does not report a melting point.'),
  },
  phaseTransition: {
    label: 'Phase transition',
    value: NOT_REPORTED,
    provenance: SILENT('The handbook calcite entry reports trimorphism with aragonite and vaterite but no transition conditions.'),
  },
  optical: [
    {
      label: 'Optical character',
      value: 'Uniaxial (−); anomalously biaxial',
      provenance: HOM(),
      note: 'Uniaxial negative, so nω > nε. The two Greek glyphs are indistinguishable in the PDF text layer; the ω/ε assignment is fixed by the optic sign, not by glyph order.',
    },
    { label: 'Refractive index nω', value: '1.658', provenance: HOM() },
    { label: 'Refractive index nε', value: '1.486', provenance: HOM() },
    { label: 'Dispersion', value: 'Very strong', provenance: HOM() },
    { label: '2V (measured)', value: '0° to small', provenance: HOM() },
    { label: 'Absorption', value: 'O > E', provenance: HOM() },
    {
      label: 'Color',
      value: 'Colorless or white; also gray, yellow, green and many other colors from included minerals; colorless in transmitted light',
      provenance: HOM(),
    },
  ],
  oxidationStates: [],
  bonding: {
    text: NOT_REPORTED,
    provenance: SILENT('The handbook calcite entry does not describe bonding. The structure panel shows the atomic arrangement reported by the CIF.'),
  },
}

export const CALCITE_GEOLOGY: GeologyInfo = {
  occurrence: [
    {
      title: 'Sedimentary',
      text: 'A major rock-forming mineral; in limestones, marbles and chalks, and as a common cement in clastic sedimentary rocks.',
    },
    {
      title: 'Hydrothermal',
      text: 'As gangue in hydrothermal veins.',
    },
    {
      title: 'Igneous',
      text: 'In alkalic to mafic igneous rocks.',
    },
    {
      title: 'Cave deposits',
      text: 'Common as speleothems in caves.',
    },
    {
      title: 'Associated minerals',
      text: 'Dolomite, celestine, fluorite, barite, pyrite, marcasite, sphalerite (low-temperature veins); zeolites, chalcedony, “chlorite” (vesicles); talc, tremolite, grossular, quartz (metamorphic); nepheline, diopside, apatite, orthoclase (igneous).',
    },
  ],
  formation:
    'A major rock-forming mineral; in limestones, marbles, chalks, a common cement in clastic sedimentary rocks, and as gangue in hydrothermal veins; in alkalic to mafic igneous rocks; common as speleothems in caves. Trimorphous with aragonite and vaterite; forms a series with rhodochrosite. Calcite group.',
  stabilityNote: {
    label: 'Stability field',
    value: NOT_REPORTED,
    provenance: SILENT('The handbook calcite entry reports trimorphism with aragonite and vaterite and a series with rhodochrosite, but no stability field or transition conditions.'),
  },
  polymorphs: [
    {
      name: 'Aragonite',
      formula: 'CaCO3',
      stability: 'CaCO3 trimorph; stability field not reported in the handbook calcite entry.',
    },
    {
      name: 'Vaterite',
      formula: 'CaCO3',
      stability: 'CaCO3 trimorph; stability field not reported in the handbook calcite entry.',
    },
  ],
  varieties: [],
  uses: [],
  localities: [
    { name: 'Helgustadanáma mine', note: 'Reydarfjord, Iceland.' },
    { name: 'Alston Moor', note: 'Cumbria, England; also Egremont and Frizington.' },
    { name: 'Weardale', note: 'Durham, England.' },
    { name: 'Liskeard', note: 'Cornwall, England.' },
    { name: 'St. Andreasberg', note: 'Harz Mountains, Germany; also Freiberg, Saxony.' },
    { name: 'Herja (Kisbánya)', note: 'Baia Mare (Nagybánya) district, Romania.' },
    { name: 'Rossie and Balmat', note: 'St. Lawrence Co., New York, USA.' },
    { name: 'Hancock', note: 'Houghton Co., Michigan, USA; also the Phoenix mine, Keeweenaw Co.' },
    { name: 'Joplin', note: 'Jasper Co., Missouri, USA; also many mines in Reynolds Co.' },
    { name: 'Tri-State district', note: 'Galena, Cherokee Co., Kansas and Picher, Ottawa Co., Oklahoma, USA.' },
    { name: 'Elmwood mine', note: 'Near Carthage, Smith Co., Tennessee, USA.' },
    { name: 'Bisbee', note: 'Cochise Co., Arizona, USA.' },
    { name: 'Santa Eulalia', note: 'Chihuahua, Mexico; also Areponapuchic Canyon.' },
    { name: 'Guanajuato', note: 'Many mines, Mexico; also Charcas, San Luis Potosi.' },
    { name: "Dal'negorsk", note: 'Primorskiy Krai, Russia.' },
    { name: 'Tsumeb', note: 'Namibia.' },
    { name: 'Mupine mine', note: 'Katanga Province, Congo (Shaba Province, Zaire).' },
  ],
  provenance: HOM(
    'Occurrence, association and distribution as reported by the handbook calcite entry, which describes calcite as abundant worldwide and names only a few of the many localities. Varieties, uses and a stability field are not reported and are left empty.',
  ),
}

export const CALCITE_ACCENT = '#fcd34d'