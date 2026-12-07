import type { GeologyInfo, MineralProperties, Provenance } from '../types/mineral'

// Every reported value below comes from the Handbook of Mineralogy beryl entry
// (©2001 Mineral Data Publishing, version 1.2). The bundled structure is the
// separate Hazen, Au & Finger (1986) determination and its numbers are never
// mixed into this block: the handbook D(calc.) 2.640 and the CIF diffraction
// density 2.646 are kept apart, as are the handbook cell ranges and the single
// refined cell.
const HOM = (detail?: string): Provenance => ({
  kind: 'literature',
  source: 'Handbook of Mineralogy',
  referenceId: 'hom-beryl',
  detail,
})

const NOT_REPORTED = 'Not reported in the Handbook of Mineralogy beryl entry.'

// An absence claim still records which source was consulted and found silent.
const SILENT = (detail: string): Provenance => ({
  kind: 'unknown',
  source: 'Handbook of Mineralogy',
  referenceId: 'hom-beryl',
  detail,
})

export const BERYL_PROPERTIES: MineralProperties = {
  hardness: {
    label: 'Hardness (Mohs)',
    value: '7.5–8',
    provenance: HOM(),
    note: 'VHN = 1190–1450, 1300 average.',
  },
  density: {
    label: 'Density',
    value: '2.63–2.97 g/cm³ (measured, increasing with alkali content; 2.7 average); 2.640 g/cm³ (calculated)',
    provenance: HOM(
      'D(meas.) = 2.63–2.97 increasing with alkali content, 2.7 average; D(calc.) = 2.640 for ideal Be3Al2Si6O18.',
    ),
    note: 'These are handbook values, not values from the bundled determination. COD 9001018 reports a diffraction density of 2.646 g/cm³ for its own cell (a = 9.208 Å, c = 9.188 Å), and the app recomputes 2.6459 g/cm³ from Z = 2 and Be3Al2Si6O18. The handbook D(calc.) 2.640 and the diffraction 2.646 differ by about 0.23% and are preserved separately rather than reconciled. The handbook cell is a range across compositions (a = 9.205–9.274 Å, c = 9.187–9.249 Å), not this single refinement. The measured range spans alkali-rich compositions and is not a single measured density for this sample.',
  },
  luster: { label: 'Luster', value: 'Vitreous; resinous', provenance: HOM() },
  streak: { label: 'Streak', value: 'White', provenance: HOM() },
  fracture: { label: 'Fracture', value: 'Conchoidal to uneven', provenance: HOM() },
  cleavage: { label: 'Cleavage', value: '{0001}, imperfect', provenance: HOM() },
  tenacity: { label: 'Tenacity', value: 'Brittle', provenance: HOM() },
  diaphaneity: { label: 'Diaphaneity', value: 'Transparent to translucent', provenance: HOM() },
  piezoelectric: {
    label: 'Piezoelectricity',
    value: NOT_REPORTED,
    provenance: SILENT(
      'The handbook beryl entry does not report piezoelectricity. No value is inferred from the centrosymmetric point group 6/m 2/m 2/m.',
    ),
  },
  meltingPoint: {
    label: 'Melting point',
    value: NOT_REPORTED,
    provenance: SILENT('The handbook beryl entry does not report a melting point.'),
  },
  phaseTransition: {
    label: 'Phase transition',
    value: NOT_REPORTED,
    provenance: SILENT('The handbook beryl entry does not report a phase transition.'),
  },
  optical: [
    {
      label: 'Optical character',
      value: 'Uniaxial (−)',
      provenance: HOM(),
    },
    {
      label: 'Refractive index nω',
      value: '1.567–1.610',
      provenance: HOM(),
      note: 'Increases with alkali content.',
    },
    {
      label: 'Refractive index nε',
      value: '1.565–1.599',
      provenance: HOM(),
      note: 'Increases with alkali content.',
    },
    {
      label: 'Pleochroism',
      value: 'Weak to distinct; O = colorless, yellowish green, light blue, yellowish red; E = sea-green, blue, purplish red',
      provenance: HOM(),
    },
    {
      label: 'Color',
      value: 'Colorless, white, pale blue to sky-blue, bluish green through green to greenish yellow or yellow, rose to peach, deep pink to raspberry-red; may be zoned; commonly colorless in thin section',
      provenance: HOM(),
    },
  ],
  oxidationStates: [],
  bonding: {
    text: NOT_REPORTED,
    provenance: SILENT(
      'The handbook beryl entry does not describe bonding. The structure panel shows the atomic arrangement reported by the CIF.',
    ),
  },
}

export const BERYL_GEOLOGY: GeologyInfo = {
  occurrence: [
    {
      title: 'Granitic rocks',
      text: 'In granites and granite pegmatites, rarely in nepheline syenites.',
    },
    {
      title: 'Metamorphic and hydrothermal',
      text: 'Also in mafic metamorphic rocks, low- to high-temperature hydrothermal veins and in vugs in rhyolite.',
    },
    {
      title: 'Crystal habit',
      text: 'Crystals prismatic to tabular, with {1010}, {0001} and {1120}; may be complexly terminated by pyramids, to 18 m and 180 t. Also radial, trapiche, columnar; granular to compact. Twinning on {hkil} forms, rarely.',
    },
    {
      title: 'Associated minerals',
      text: 'Quartz, feldspar, muscovite, lepidolite, spodumene, amblygonite, tourmaline, topaz, cassiterite, columbite, tantalite.',
    },
  ],
  formation:
    'In granites and granite pegmatites, rarely in nepheline syenites; also in mafic metamorphic rocks, low- to high-temperature hydrothermal veins and in vugs in rhyolite. The handbook reports that both density and refractive indices increase with alkali content.',
  stabilityNote: {
    label: 'Stability field',
    value: NOT_REPORTED,
    provenance: SILENT('The handbook beryl entry does not report a stability field or phase relations.'),
  },
  polymorphs: [],
  // D1: the handbook beryl entry has no varieties section and reports no color
  // causes. Gem variety names are not IMA–CNMNC approved species (Warr 2021
  // lists none of them), so nothing is curated here without a further primary
  // source. The handbook's "exceptional green crystals" and "fine red crystals"
  // are locality descriptions, kept as such below, not variety entries.
  varieties: [],
  uses: [],
  localities: [
    { name: 'Mursinka-Alabashka area, near Yekaterinburg (Sverdlovsk), Ural Mountains, Russia', note: 'Also from Nerchinsk south to Borzya, Adun-Chilon Mountains, Siberia.' },
    { name: 'Volhynia, Ukraine', note: '' },
    { name: 'Muiâne pegmatite, Alto Ligonha district, Mozambique', note: '' },
    { name: 'Mt Bity, south of Antsirabe, Madagascar', note: 'Giant crystals from the Malakialina district.' },
    { name: 'Rafin-Gabas Hills, near Jos, Nigeria', note: '' },
    { name: 'Sandawana-Belingwe area, Mweza Range, Zimbabwe', note: '' },
    { name: 'Muzo and Chivor districts, Boyacá Province, Colombia', note: 'Exceptional green crystals.' },
    { name: 'Minas Gerais, Brazil', note: 'Large districts around Teófilo Otoni, Governador Valadares, Conselheiro Pena and Itabira.' },
    { name: 'Mingora, Swat district, Pakistan', note: 'Also Dassu and the Skardu district; Kunar and Nagar near Karimabad, Hunza district.' },
    { name: 'Khenj, Panjshir Valley, Afghanistan', note: '' },
    { name: 'Pala and Rincon districts, San Diego Co., California, USA', note: '' },
    { name: 'Hiddenite, Alexander Co., North Carolina, USA', note: '' },
    { name: 'Wah Wah Mountains, Beaver Co., Utah, USA', note: 'Fine red crystals.' },
    { name: 'Mt Antero, Chaffee Co., Colorado, USA', note: '' },
    { name: 'Sawtooth Mountains area, Idaho, USA', note: '' },
  ],
  provenance: HOM(
    'Occurrence, association and distribution as reported by the handbook beryl entry. That entry has no varieties section and reports no color causes, so varieties is left empty; gem variety names are not IMA–CNMNC approved species. Polymorphs, uses and a stability field are also not reported. Locality diacritics were recovered from the PDF content stream and its legacy font encoding.',
  ),
}

export const BERYL_ACCENT = '#6ee7b7'