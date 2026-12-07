import type {
  GeologyInfo,
  MineralProperties,
  Provenance,
  RamanDataset,
} from '../types/mineral'

const LIT = (source: string, referenceId: string, detail?: string): Provenance => ({
  kind: 'literature',
  source,
  referenceId,
  detail,
})

const ENC = (detail?: string): Provenance => ({
  kind: 'encyclopedic',
  source: 'General mineralogical reference',
  referenceId: 'mindat',
  detail,
})

export const QUARTZ_PROPERTIES: MineralProperties = {
  hardness: {
    label: 'Hardness (Mohs)',
    value: '7',
    provenance: LIT('Handbook of Mineralogy', 'hom'),
    note: 'Quartz is the reference mineral for hardness 7 on the Mohs scale.',
  },
  density: {
    label: 'Density',
    value: '2.65 g/cm³',
    provenance: LIT('Handbook of Mineralogy', 'hom'),
    note: 'The structure panel also shows density calculated from the imported cell (≈2.65 g/cm³) and the diffraction density reported in the CIF.',
  },
  luster: { label: 'Luster', value: 'Vitreous', provenance: LIT('Handbook of Mineralogy', 'hom') },
  streak: { label: 'Streak', value: 'White', provenance: LIT('Handbook of Mineralogy', 'hom') },
  fracture: { label: 'Fracture', value: 'Conchoidal', provenance: LIT('Handbook of Mineralogy', 'hom') },
  cleavage: {
    label: 'Cleavage',
    value: 'None observed',
    provenance: LIT('Handbook of Mineralogy', 'hom'),
    note: 'Weak rhombohedral parting may occur.',
  },
  tenacity: { label: 'Tenacity', value: 'Brittle', provenance: LIT('Handbook of Mineralogy', 'hom') },
  diaphaneity: {
    label: 'Diaphaneity',
    value: 'Transparent to translucent',
    provenance: LIT('Handbook of Mineralogy', 'hom'),
  },
  piezoelectric: {
    label: 'Piezoelectricity',
    value: 'Yes',
    provenance: LIT('Handbook of Mineralogy', 'hom', 'Consistent with the non-centrosymmetric point group 32.'),
  },
  meltingPoint: {
    label: 'Melting point',
    value: '≈1713 °C',
    provenance: LIT('Handbook of Mineralogy', 'hom'),
  },
  phaseTransition: {
    label: 'α → β transition',
    value: '573 °C at 1 atm',
    provenance: LIT('Hemley et al. (1994)', 'hemley1994'),
    note: 'Displacive transition from trigonal α-quartz (P3₂21 / P3₁21) to hexagonal β-quartz (P6₂22 / P6₄22).',
  },
  optical: [
    { label: 'Optical character', value: 'Uniaxial (+)', provenance: LIT('Handbook of Mineralogy', 'hom') },
    { label: 'Refractive index nω', value: '1.544', provenance: LIT('Handbook of Mineralogy', 'hom') },
    { label: 'Refractive index nε', value: '1.553', provenance: LIT('Handbook of Mineralogy', 'hom') },
    { label: 'Birefringence', value: '0.009', provenance: LIT('Handbook of Mineralogy', 'hom') },
  ],
  oxidationStates: [
    { element: 'Si', state: '+4' },
    { element: 'O', state: '−2' },
  ],
  bonding: {
    text: 'α-quartz is a framework silicate: every SiO4 tetrahedron shares all four corners with neighbouring tetrahedra, producing a continuous three-dimensional Si–O network with Si–O–Si bridges. The tetrahedra form helical chains along the c axis, which is the structural origin of quartz’s enantiomorphism (left- and right-handed forms) and its piezoelectricity. Bonding is predominantly covalent with partial ionic character (Pauling electronegativities: Si 1.90, O 3.44).',
    provenance: ENC('Framework-silicate description; electronegativity values are standard Pauling constants.'),
  },
}

// Experimental band positions: Sato & McMillan (1987), as compiled in Table 2 of
// Li et al. (2024). Mode numbers and A1/E symmetries: PBE0 calculation, Li et al. (2024).
// relIntensity and fwhm are SCHEMATIC values chosen for the illustrative plot only.
export const QUARTZ_RAMAN: RamanDataset = {
  excitationNm: null,
  peaks: [
    { position: 128, symmetry: 'E', mode: '4–5', weak: false, relIntensity: 0.27, fwhm: 7 },
    { position: 206, symmetry: 'A1', mode: '6', weak: false, relIntensity: 0.14, fwhm: 8 },
    { position: 263, symmetry: 'E', mode: '7–8', weak: false, relIntensity: 0.045, fwhm: 9 },
    { position: 354, symmetry: 'A1', mode: '9', weak: false, relIntensity: 0.09, fwhm: 9 },
    { position: 394, symmetry: 'E', mode: '11–12', weak: false, relIntensity: 0.03, fwhm: 10 },
    { position: 402, symmetry: 'E', mode: '13–14', weak: false, relIntensity: 0.035, fwhm: 10 },
    { position: 464, symmetry: 'A1', mode: '15', weak: false, relIntensity: 1.0, fwhm: 8 },
    { position: 697, symmetry: 'E', mode: '17–18', weak: false, relIntensity: 0.035, fwhm: 11 },
    { position: 797, symmetry: 'E', mode: '20–21', weak: false, relIntensity: 0.04, fwhm: 11 },
    { position: 809, symmetry: 'E', mode: null, weak: true, relIntensity: 0.02, fwhm: 12 },
    { position: 1066, symmetry: 'E', mode: '22–23', weak: true, relIntensity: 0.02, fwhm: 13 },
    { position: 1083, symmetry: 'A1', mode: '25', weak: false, relIntensity: 0.1, fwhm: 12 },
    { position: 1161, symmetry: 'E', mode: '26–27', weak: false, relIntensity: 0.075, fwhm: 13 },
    { position: 1232, symmetry: 'E', mode: null, weak: true, relIntensity: 0.015, fwhm: 14 },
  ],
  positionsProvenance: {
    kind: 'experimental',
    source: 'Sato & McMillan (1987)',
    referenceId: 'sato1987',
    detail: 'Experimental Raman frequencies of α-quartz; values as compiled in Table 2 of Li et al. (2024). Bands marked weak were reported as barely identifiable in the original spectrum.',
  },
  symmetryProvenance: {
    kind: 'calculated',
    source: 'Li et al. (2024), PBE0',
    referenceId: 'li2024',
    detail: 'Γ-point mode symmetries and numbering from hybrid-functional (PBE0) lattice-dynamics calculations. Parenthesized E assignments follow the experimental paper where the calculation does not resolve the mode.',
  },
  shapeProvenance: {
    kind: 'illustrative',
    source: 'Schematic band shapes',
    detail: 'Relative intensities, widths and the continuous curve are illustrative only — they are NOT measured values. Only band positions and symmetry labels are sourced.',
  },
  note: 'The 464 cm⁻¹ A1 line is the strongest Raman feature of α-quartz and is widely used for phase identification; the 128 cm⁻¹ E mode is the lowest-frequency optical vibration and is both Raman- and infrared-active.',
}

export const QUARTZ_GEOLOGY: GeologyInfo = {
  occurrence: [
    {
      title: 'Igneous',
      text: 'Essential constituent of felsic plutonic rocks — granite, granodiorite, tonalite and pegmatite — crystallizing from silica-saturated magmas. Pegmatites yield the largest, best-formed crystals.',
    },
    {
      title: 'Hydrothermal',
      text: 'The most common vein mineral: precipitates from silica-bearing fluids across a wide temperature range, forming vein quartz, geodes, agate and the classic crystal pockets of alpine-type fissures.',
    },
    {
      title: 'Metamorphic',
      text: 'Stable through most metamorphic grades; a major phase of schists, gneisses and quartzites. Recrystallization of sedimentary quartz produces massive quartzite.',
    },
    {
      title: 'Sedimentary',
      text: 'Dominant detrital mineral in sandstones and sands owing to its hardness and chemical resistance; also occurs as microcrystalline chert, flint and authigenic overgrowths and cements.',
    },
  ],
  formation:
    'Quartz crystallizes wherever fluids or melts are saturated in silica at temperatures below the α–β inversion. Because it is mechanically hard (Mohs 7) and chemically resistant at surface conditions, it survives weathering and transport, which is why it dominates the world’s sands and sandstones.',
  stabilityNote: {
    label: 'Stability field',
    value: 'α-quartz is the stable SiO2 polymorph at ambient conditions; it inverts displacively to β-quartz at 573 °C (1 atm).',
    provenance: LIT('Hemley et al. (1994)', 'hemley1994'),
    note: 'At higher pressures the denser polymorphs coesite and then stishovite become stable; tridymite and cristobalite are the high-temperature, low-pressure forms.',
  },
  polymorphs: [
    { name: 'α-quartz (low quartz)', formula: 'SiO2', stability: 'Stable at ambient T and P; trigonal' },
    { name: 'β-quartz (high quartz)', formula: 'SiO2', stability: 'Stable above 573 °C at 1 atm; hexagonal' },
    { name: 'Tridymite', formula: 'SiO2', stability: 'High-T, low-P field (≈870–1470 °C at 1 atm)' },
    { name: 'Cristobalite', formula: 'SiO2', stability: 'High-T field (≈1470–1713 °C at 1 atm)' },
    { name: 'Coesite', formula: 'SiO2', stability: 'High-P polymorph (≈2–3 GPa and above)' },
    { name: 'Stishovite', formula: 'SiO2', stability: 'Very high-P polymorph (≈7.5 GPa and above); rutile-type, octahedral Si' },
  ],
  varieties: [
    { name: 'Rock crystal', color: '#dbe7f5', cause: 'Pure, colorless SiO2; the default reference variety.' },
    { name: 'Amethyst', color: '#9b5de5', cause: 'Purple; iron-related color centers activated by natural irradiation.' },
    { name: 'Citrine', color: '#f4b942', cause: 'Yellow to orange; iron-related color centers (often heat-treated amethyst in commerce).' },
    { name: 'Smoky quartz', color: '#6b5b4e', cause: 'Brown to black; aluminum-related color centers activated by irradiation.' },
    { name: 'Rose quartz', color: '#f2a7c3', cause: 'Pink; typically from microscopic fibrous inclusions (often dumortierite-like).' },
    { name: 'Milky quartz', color: '#e9eef4', cause: 'White, translucent; abundant fluid or gas micro-inclusions.' },
  ],
  uses: [
    'Frequency control: piezoelectric resonators and oscillators (watches, radios, electronics).',
    'Glass, ceramics and refractories; silica sand is the primary glass-making feedstock.',
    'Optics: UV-grade fused silica windows, lenses and fibers.',
    'Metallurgy and silicon production: source of metallurgical-grade silicon.',
    'Gemstones and ornamental stone: amethyst, citrine, rose quartz, agate and jasper.',
    'Construction: sand aggregate, quartzite dimension stone, engineered stone surfaces.',
  ],
  localities: [
    { name: 'Minas Gerais, Brazil', note: 'World-class pegmatite pockets; major source of gem and electronic-grade quartz.' },
    { name: 'Arkansas, USA', note: 'Ouachita Mountains hydrothermal veins; historic source of oscillator-grade crystals.' },
    { name: 'Swiss & French Alps', note: 'Classic alpine-type fissures; museum-quality smoky quartz and rock crystal.' },
    { name: 'Madagascar', note: 'Pegmatites yielding large rose quartz and rock crystal masses.' },
    { name: 'Herkimer, New York, USA', note: '“Herkimer diamonds” — doubly terminated crystals in dolostone cavities.' },
  ],
  provenance: ENC('Occurrence, varieties, uses and localities are encyclopedic summaries; polymorph stability fields follow Hemley et al. (1994) and are shown schematically in the diagram.'),
}

export const QUARTZ_ACCENT = '#7dd3fc'

export const PLANNED_MINERALS = [
  { name: 'Fluorite', formula: 'CaF2' },
  { name: 'Corundum', formula: 'Al2O3' },
]