import type { GeologyInfo, MineralProperties, Provenance } from '../types/mineral'

// Every reported value below comes from the Handbook of Mineralogy rutile entry
// (©2001–2005 Mineral Data Publishing, version 1). The bundled structure is the
// separate Meagher & Lager (1979) 25 °C determination and its numbers are never
// mixed into this block: the handbook D(calc.) 4.25 and the CIF diffraction
// density 4.250 are kept apart, as are the handbook "synthetic" cell and the
// single refined cell.
const HOM = (detail?: string): Provenance => ({
  kind: 'literature',
  source: 'Handbook of Mineralogy',
  referenceId: 'hom-rutile',
  detail,
})

const NOT_REPORTED = 'Not reported in the Handbook of Mineralogy rutile entry.'

// An absence claim still records which source was consulted and found silent.
const SILENT = (detail: string): Provenance => ({
  kind: 'unknown',
  source: 'Handbook of Mineralogy',
  referenceId: 'hom-rutile',
  detail,
})

export const RUTILE_PROPERTIES: MineralProperties = {
  hardness: {
    label: 'Hardness (Mohs)',
    value: '6–6.5',
    provenance: HOM(),
    note: 'VHN = 894–974 (100 g load).',
  },
  density: {
    label: 'Density',
    value: '4.23(2) g/cm³ (measured, increasing with Nb–Ta content); 4.25 g/cm³ (calculated)',
    provenance: HOM(
      'D(meas.) = 4.23(2) increasing with Nb–Ta content; D(calc.) = 4.25 for ideal TiO2.',
    ),
    note: 'These are handbook values, not values from the bundled determination. COD 9004141 reports a diffraction density of 4.250 g/cm³ for its own cell (a = b = 4.593 Å, c = 2.959 Å), and the app recomputes 4.24911 g/cm³ from Z = 2 and TiO2. Four quantities are kept apart: the handbook measured 4.23(2), the handbook calculated 4.25, the CIF diffraction 4.250 and the app-derived 4.24911. The handbook cell (a = 4.5937 Å, c = 2.9587 Å) is labelled "synthetic" and is not this refinement. The measured value increases with Nb–Ta content and is not a single measurement of this sample.',
  },
  luster: { label: 'Luster', value: 'Adamantine to submetallic', provenance: HOM() },
  streak: {
    label: 'Streak',
    value: 'Pale brown, yellowish brown; gray, greenish black with high Nb–Ta',
    provenance: HOM(),
  },
  fracture: { label: 'Fracture', value: 'Conchoidal, subconchoidal, uneven', provenance: HOM() },
  cleavage: {
    label: 'Cleavage',
    value: '{110}, good; {100}, moderate; {111}, in traces',
    provenance: HOM(),
  },
  tenacity: { label: 'Tenacity', value: 'Brittle', provenance: HOM() },
  diaphaneity: {
    label: 'Diaphaneity',
    value: 'Opaque, transparent in thin fragments',
    provenance: HOM(),
  },
  piezoelectric: {
    label: 'Piezoelectricity',
    value: NOT_REPORTED,
    provenance: SILENT(
      'The handbook rutile entry does not report piezoelectricity. No value is inferred from the centrosymmetric point group 4/m 2/m 2/m.',
    ),
  },
  meltingPoint: {
    label: 'Melting point',
    value: NOT_REPORTED,
    provenance: SILENT('The handbook rutile entry does not report a melting point.'),
  },
  phaseTransition: {
    label: 'Phase transition',
    value: NOT_REPORTED,
    provenance: SILENT(
      'The handbook rutile entry does not report a phase transition. Trimorphism with anatase and brookite is a polymorph relation, not a reported transition condition.',
    ),
  },
  optical: [
    {
      label: 'Optical character',
      value: 'Uniaxial (+)',
      provenance: HOM(),
    },
    {
      label: 'Refractive index nω',
      value: '2.605–2.613',
      provenance: HOM(),
    },
    {
      label: 'Refractive index nε',
      value: '2.899–2.901',
      provenance: HOM(),
    },
    {
      label: 'Pleochroism',
      value: 'Distinct; red, brown, yellow, green',
      provenance: HOM(),
    },
    {
      label: 'Dispersion',
      value: 'Strong',
      provenance: HOM(),
    },
    {
      label: 'Absorption',
      value: 'E > O',
      provenance: HOM(),
    },
    {
      label: 'Anisotropism',
      value: 'Strong',
      provenance: HOM(),
    },
    {
      label: 'Color',
      value: 'Reddish brown, red, pale yellow, pale blue, violet, rarely grass-green; black if high in Nb–Ta; red to brownish red, pale yellow in transmitted light, deep brown to green with high Nb–Ta; in reflected light, gray with bluish tint, with white, yellow, or red internal reflections',
      provenance: HOM(),
    },
    {
      label: 'Reflectance R1–R2',
      value: '(400) 23.7–27.0, (420) 23.2–26.5, (440) 22.7–26.0, (460) 22.2–25.5, (480) 21.7–25.1, (500) 21.3–24.7, (520) 20.9–24.3, (540) 20.6–24.0, (560) 20.2–23.6, (580) 20.0–23.4, (600) 19.7–23.1, (620) 19.5–22.9, (640) 19.2–22.8, (660) 19.1–22.6, (680) 19.0–22.5, (700) 18.9–22.5',
      provenance: HOM(),
      note: 'Transcribed verbatim as the R1–R2 pair at each listed wavelength. The entry states no unit and no measurement condition, so none is added.',
    },
    {
      // The handbook reports "Photosensitive" under Physical Properties, and
      // MineralProperties has no photosensitivity field. Carried here rather than
      // dropped or given a new schema slot.
      label: 'Photosensitivity',
      value: 'Photosensitive',
      provenance: HOM(),
      note: 'Reported under Physical Properties in the handbook entry; carried in the optical list because the schema has no separate photosensitivity field.',
    },
  ],
  oxidationStates: [],
  bonding: {
    text: NOT_REPORTED,
    provenance: SILENT(
      'The handbook rutile entry does not describe bonding. The structure panel shows the atomic arrangement reported by the CIF.',
    ),
  },
}

export const RUTILE_GEOLOGY: GeologyInfo = {
  occurrence: [
    {
      title: 'Igneous and pegmatitic',
      text: 'A common high-temperature, high-pressure accessory mineral in igneous rocks, anorthosite, and granite pegmatite.',
    },
    {
      title: 'Hydrothermal and metamorphic',
      text: 'In hydrothermally-altered rocks; in gneiss, schist, contact metamorphosed limestone.',
    },
    {
      title: 'Sedimentary and detrital',
      text: 'In clays, shales; a common detrital mineral.',
    },
    {
      title: 'Crystal habit',
      text: 'Crystals prismatic, elongated and striated [001], to 25 cm, showing {110}, {010}, terminated by {101} or {111}, many others; equant, rarely dipyramidal; massive. Twinning on {011}, common, or {031}, geniculated, reticulated; as contact twins with two, six, or eight individuals, cyclic, polysynthetic.',
    },
    {
      title: 'Associated minerals',
      text: 'Anatase, brookite, hematite, ilmenite, apatite, adularia, albite, titanite, chlorite, pyrophyllite, calcite, quartz.',
    },
  ],
  formation:
    'A common high-temperature, high-pressure accessory mineral in igneous rocks, anorthosite and granite pegmatite; also in hydrothermally-altered rocks, gneiss, schist and contact metamorphosed limestone, in clays and shales, and as a common detrital mineral. The handbook reports that the measured density increases with Nb–Ta content.',
  stabilityNote: {
    label: 'Stability field',
    value: NOT_REPORTED,
    provenance: SILENT('The handbook rutile entry does not report a stability field or phase relations.'),
  },
  polymorphs: [
    {
      name: 'Anatase',
      formula: 'TiO2',
      stability: 'TiO2 trimorph; stability field not reported in the handbook rutile entry.',
    },
    {
      name: 'Brookite',
      formula: 'TiO2',
      stability: 'TiO2 trimorph; stability field not reported in the handbook rutile entry.',
    },
  ],
  // The handbook rutile entry has no varieties section. Sagenite, ilmenorutile and
  // strüverite are variety or series names that this source does not report, so
  // nothing is curated here without a further primary source.
  varieties: [],
  uses: [],
  localities: [
    { name: 'Cavradi, Tavetsch, Graubünden, Switzerland', note: '' },
    { name: 'Lodrino, Tessin, Switzerland', note: '' },
    { name: 'Pfitschtal, Trentino-Alto Adige, Italy', note: '' },
    { name: 'Saualpe, Styria, Austria', note: 'Also at Herzogberg, near Modriach.' },
    { name: 'Kassoi Brod, Ural Mountains, Russia', note: '' },
    { name: 'Magnet Cove, Hot Spring Co., Arkansas, USA', note: '' },
    {
      name: 'Graves Mountain, Washington, Lincoln Co., Georgia, USA',
      note: 'Source of the handbook chemical analysis (TiO2 97.46, Fe2O3 2.62, total 100.08): an Fe-bearing natural sample, not ideal TiO2, and not the composition of this record.',
    },
    { name: 'Stony Point, Alexander Co., North Carolina, USA', note: '' },
    { name: 'Parkesburg, Chester Co., Pennsylvania, USA', note: 'And elsewhere in Chester Co.' },
    { name: 'Champion mine, White Mountains, Mono Co., California, USA', note: '' },
    { name: 'Conquista, Bahia, Brazil', note: 'Large crystals; also at Ibitiara, Bahia.' },
    { name: 'Giftkuppe mine, Omaruru, Namibia', note: '' },
  ],
  provenance: HOM(
    'Occurrence, association and distribution as reported by the handbook rutile entry. That entry has no varieties section and reports no uses, stability field or phase-transition conditions, so those are left empty or unknown. Its chemical analysis is an Fe-bearing sample from Graves Mountain, Georgia, recorded as a locality note rather than as the composition of this record. The fi ligature (font code 12) and the Graubünden dieresis (font code 127) were recovered from the PDF content stream and its embedded font encoding.',
  ),
}

export const RUTILE_ACCENT = '#fb923c'