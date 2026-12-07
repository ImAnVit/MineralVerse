import type { MineralRecord, StructureData } from '../types/mineral'
import { parseCif } from '../lib/cif'
import { canonicalFormula } from '../lib/chemistry'
import { cellContents } from '../lib/validate'
import { codSourceUrl, extractLicense, extractRetrieved, sha256Hex } from '../lib/provenance'
import quartzCifText from './quartz.cif?raw'
import haliteCifText from './halite.cif?raw'
import calciteCifText from './calcite.cif?raw'
import berylCifText from './beryl.cif?raw'
import rutileCifText from './rutile.cif?raw'
import gypsumCifText from './gypsum.cif?raw'
import pyriteCifText from './pyrite.cif?raw'
import forsteriteCifText from './forsterite.cif?raw'
import grossularCifText from './grossular.cif?raw'
import { QUARTZ_ACCENT, QUARTZ_GEOLOGY, QUARTZ_PROPERTIES, QUARTZ_RAMAN } from './quartz'
import { HALITE_ACCENT, HALITE_GEOLOGY, HALITE_PROPERTIES } from './halite'
import { CALCITE_ACCENT, CALCITE_GEOLOGY, CALCITE_PROPERTIES } from './calcite'
import { BERYL_ACCENT, BERYL_GEOLOGY, BERYL_PROPERTIES } from './beryl'
import { RUTILE_ACCENT, RUTILE_GEOLOGY, RUTILE_PROPERTIES } from './rutile'
import { GYPSUM_ACCENT, GYPSUM_PROPERTIES } from './gypsum'
import { PYRITE_ACCENT, PYRITE_GEOLOGY, PYRITE_PROPERTIES } from './pyrite'
import { FORSTERITE_ACCENT, FORSTERITE_GEOLOGY, FORSTERITE_PROPERTIES } from './forsterite'
import { GROSSULAR_ACCENT, GROSSULAR_GEOLOGY, GROSSULAR_PROPERTIES } from './grossular'

export const BUNDLED_QUARTZ_CIF = quartzCifText
export const BUNDLED_HALITE_CIF = haliteCifText
export const BUNDLED_CALCITE_CIF = calciteCifText
export const BUNDLED_BERYL_CIF = berylCifText
export const BUNDLED_RUTILE_CIF = rutileCifText
export const BUNDLED_GYPSUM_CIF = gypsumCifText
export const BUNDLED_PYRITE_CIF = pyriteCifText
export const BUNDLED_FORSTERITE_CIF = forsteriteCifText
export const BUNDLED_GROSSULAR_CIF = grossularCifText

// SHA-256 of the bundled quartz.cif text (LF, 2354 bytes). Precomputed so the
// synchronous bundled-record builder carries the same checksum the async
// importer would derive; verified against sha256Hex(BUNDLED_QUARTZ_CIF) in tests.
const QUARTZ_SHA256 = '573e4a570f2cf9e5c338cfb4f23c94fe6c6254de5ee90d9851204d912aa5ea48'

export function buildQuartzRecord(): MineralRecord {
  const result = parseCif(quartzCifText, 'Bundled α-quartz reference CIF')
  if (!result.structure) {
    throw new Error(`Bundled quartz CIF failed validation: ${result.report.errors.join('; ')}`)
  }
  const structure = result.structure
  structure.provenance = {
    kind: 'experimental',
    source: 'COD 9000775 · AMCSD 0000789',
    referenceId: 'levien1980',
    detail:
      'Levien, Prewitt & Weidner (1980), American Mineralogist 65, 920–930 — single-crystal X-ray refinement at P = 1 atm. CIF retrieved from the Crystallography Open Database.',
    accessed: '2026-11-11',
    fileName: 'quartz.cif',
    sha256: QUARTZ_SHA256,
    sourceId: '9000775',
    sourceUrl: codSourceUrl('9000775'),
    retrieved: extractRetrieved(quartzCifText),
    imported: '2026-11-11',
    license: extractLicense(quartzCifText),
  }
  return {
    schemaVersion: '1.0.0',
    id: 'quartz-alpha',
    name: 'α-Quartz',
    formula: 'SiO2',
    accent: QUARTZ_ACCENT,
    bundled: true,
    structure,
    properties: QUARTZ_PROPERTIES,
    raman: QUARTZ_RAMAN,
    geology: QUARTZ_GEOLOGY,
    sources: [
      'levien1980',
      'sato1987',
      'li2024',
      'hom',
      'hemley1994',
      'cordero2008',
      'bondi1964',
      'iupac2021',
      'jmol',
      'mindat',
      'rruff',
    ],
  }
}

// SHA-256 of the bundled halite.cif text (LF, 4632 bytes). Precomputed so the
// synchronous bundled-record builder carries the same checksum the async
// importer would derive; verified against sha256Hex(BUNDLED_HALITE_CIF) in tests.
const HALITE_SHA256 = '13e13dd4ffecc864efe30f4d0e3b008e670c697053bc56a4c9e50bca1bd95d61'

export function buildHaliteRecord(): MineralRecord {
  const result = parseCif(haliteCifText, 'Bundled halite reference CIF')
  if (!result.structure) {
    throw new Error(`Bundled halite CIF failed validation: ${result.report.errors.join('; ')}`)
  }
  const structure = result.structure
  structure.provenance = {
    kind: 'experimental',
    source: 'COD 9000629 · AMCSD 0000641',
    referenceId: 'finger1978',
    detail:
      'Finger & King (1978), American Mineralogist 63, 337–342 — single-crystal refinement of NaCl at 32 kbar (3.2 GPa) in a diamond cell, not at ambient pressure. CIF retrieved from the Crystallography Open Database. The file carries no _diffrn_ambient_pressure or _diffrn_ambient_temperature tags, so conditions is left null; the ambient handbook cell and densities are curated separately in HALITE_PROPERTIES.',
    fileName: 'halite.cif',
    sha256: HALITE_SHA256,
    sourceId: '9000629',
    sourceUrl: codSourceUrl('9000629'),
    retrieved: extractRetrieved(haliteCifText),
    imported: '2026-11-14',
    license: extractLicense(haliteCifText),
  }
  return {
    schemaVersion: '1.0.0',
    id: 'halite',
    name: 'Halite',
    formula: 'NaCl',
    accent: HALITE_ACCENT,
    bundled: true,
    structure,
    properties: HALITE_PROPERTIES,
    raman: null,
    geology: HALITE_GEOLOGY,
    sources: ['finger1978', 'hom-halite', 'warr2021'],
  }
}

// SHA-256 of the bundled calcite.cif text (LF, 3087 bytes). Precomputed so the
// synchronous bundled-record builder carries the same checksum the async
// importer would derive; verified against sha256Hex(BUNDLED_CALCITE_CIF) in tests.
const CALCITE_SHA256 = 'c596e4a99149426e0ec393bc53cc6048f3ab3a682f65a8da83668ea16777a112'

export function buildCalciteRecord(): MineralRecord {
  const result = parseCif(calciteCifText, 'Bundled calcite reference CIF')
  if (!result.structure) {
    throw new Error(`Bundled calcite CIF failed validation: ${result.report.errors.join('; ')}`)
  }
  const structure = result.structure
  structure.provenance = {
    kind: 'experimental',
    source: 'COD 9000965 · AMCSD 0000984',
    referenceId: 'markgraf1985',
    detail:
      'Markgraf & Reeder (1985), American Mineralogist 70, 590–600 — the 24 °C determination of calcite; the publication title in the file carries "Sample: T = 24 C". CIF retrieved from the Crystallography Open Database (COD 9000965), originally from the American Mineralogist Crystal Structure Database (AMCSD 0000984); bundled copy is COD revision 291269 dated 2024-04-18. COD generated _diffrn_ambient_temperature = 297.15 from that comment, so conditions reads "T = 297.15 K"; the file carries no _diffrn_ambient_pressure tag, so no pressure is inferred. The handbook ambient cell (a = 4.9896(2) Å, c = 17.0610(11) Å) and its measured and calculated densities are curated separately in CALCITE_PROPERTIES.',
    fileName: 'calcite.cif',
    sha256: CALCITE_SHA256,
    sourceId: '9000965',
    sourceUrl: codSourceUrl('9000965'),
    retrieved: extractRetrieved(calciteCifText),
    imported: '2026-11-14',
    license: extractLicense(calciteCifText),
  }
  return {
    schemaVersion: '1.0.0',
    id: 'calcite',
    name: 'Calcite',
    formula: 'CaCO3',
    accent: CALCITE_ACCENT,
    bundled: true,
    structure,
    properties: CALCITE_PROPERTIES,
    raman: null,
    geology: CALCITE_GEOLOGY,
    sources: ['markgraf1985', 'hom-calcite', 'warr2021'],
  }
}

// SHA-256 of the bundled beryl.cif text (LF, 2561 bytes). Precomputed so the
// synchronous bundled-record builder carries the same checksum the async
// importer would derive; verified against sha256Hex(BUNDLED_BERYL_CIF) in tests.
const BERYL_SHA256 = 'e8b34d7d7f39c09bf232ecc1cfdd80b7f7ab1dcf1759ebb62b30a1f72ad75e2c'

export function buildBerylRecord(): MineralRecord {
  const result = parseCif(berylCifText, 'Bundled beryl reference CIF')
  if (!result.structure) {
    throw new Error(`Bundled beryl CIF failed validation: ${result.report.errors.join('; ')}`)
  }
  const structure = result.structure
  structure.provenance = {
    kind: 'experimental',
    source: 'COD 9001018 · AMCSD 0001040',
    referenceId: 'hazen1986',
    detail:
      'Hazen, Au & Finger (1986), American Mineralogist 71, 977–984 — single-crystal refinement of the sample at "Pressure = .001 kbar" (100 kPa). CIF retrieved from the Crystallography Open Database (COD 9001018), originally from the American Mineralogist Crystal Structure Database (AMCSD 0001040); bundled copy is COD revision 291269 dated 2024-04-18. COD inserted Z = 2 in that revision ("cif/9: Inserting Z values for entries in the 9 range"), so Z was not reported by AMCSD. The file carries _diffrn_ambient_pressure 100 but no _diffrn_ambient_temperature, so conditions reads "P = 100 kPa" and no temperature is inferred. The file reports only _atom_site_U_iso_or_equiv, which the parser does not read: sites[].uij stays null and the isotropic ADPs (Be 0.00722, Al 0.00646, Si 0.00557, O1 0.01039, O2 0.00861 Å²) are preserved in rawCif alone. No _chemical_compound_source tag is present and AMCSD was unreachable, so the sample origin is unverified and none is asserted. The handbook cell ranges and its measured and calculated densities are curated separately in BERYL_PROPERTIES.',
    fileName: 'beryl.cif',
    sha256: BERYL_SHA256,
    sourceId: '9001018',
    sourceUrl: codSourceUrl('9001018'),
    retrieved: extractRetrieved(berylCifText),
    imported: '2026-11-14',
    license: extractLicense(berylCifText),
  }
  return {
    schemaVersion: '1.0.0',
    id: 'beryl',
    name: 'Beryl',
    formula: 'Be3Al2Si6O18',
    accent: BERYL_ACCENT,
    bundled: true,
    structure,
    properties: BERYL_PROPERTIES,
    raman: null,
    geology: BERYL_GEOLOGY,
    sources: ['hazen1986', 'hom-beryl', 'warr2021'],
  }
}

// SHA-256 of the bundled rutile.cif text (LF, 2672 bytes). Precomputed so the
// synchronous bundled-record builder carries the same checksum the async
// importer would derive; verified against sha256Hex(BUNDLED_RUTILE_CIF) in tests.
const RUTILE_SHA256 = 'ce9abab142351e802bde3eb40dbb554bb3ccec08e8c6ddc4299c0c532e9794ce'

export function buildRutileRecord(): MineralRecord {
  const result = parseCif(rutileCifText, 'Bundled rutile reference CIF')
  if (!result.structure) {
    throw new Error(`Bundled rutile CIF failed validation: ${result.report.errors.join('; ')}`)
  }
  const structure = result.structure
  structure.provenance = {
    kind: 'experimental',
    source: 'COD 9004141 · AMCSD 0005164',
    referenceId: 'meagher1979',
    detail:
      'Meagher & Lager (1979), The Canadian Mineralogist 17, 77–85 — single-crystal refinement of the sample at "Sample at 25 degrees C". CIF retrieved from the Crystallography Open Database (COD 9004141), originally from the American Mineralogist Crystal Structure Database (AMCSD 0005164); bundled copy is COD revision 291351 dated 2024-04-25. The file carries no _diffrn_ambient_temperature or _diffrn_ambient_pressure tag, so conditions is left null: the 25 °C temperature is reported only in the publication title text and the pressure is undocumented. The file has no _atom_site_occupancy column, so the parser defaults every site to occupancy 1; that is a parser default, not a reported measurement. Anisotropic _atom_site_aniso_U_ij values are read into sites[].uij; the file also carries _atom_site_U_iso_or_equiv, which the parser does not read and which survives in rawCif alone. No _chemical_compound_source tag is present and AMCSD was unreachable, so no natural or synthetic sample origin is asserted. The handbook cell (a = 4.5937 Å, c = 2.9587 Å, labelled "synthetic") and its measured and calculated densities are curated separately in RUTILE_PROPERTIES.',
    fileName: 'rutile.cif',
    sha256: RUTILE_SHA256,
    sourceId: '9004141',
    sourceUrl: codSourceUrl('9004141'),
    retrieved: extractRetrieved(rutileCifText),
    imported: '2026-11-15',
    license: extractLicense(rutileCifText),
  }
  return {
    schemaVersion: '1.0.0',
    id: 'rutile',
    name: 'Rutile',
    formula: 'TiO2',
    accent: RUTILE_ACCENT,
    bundled: true,
    structure,
    properties: RUTILE_PROPERTIES,
    raman: null,
    geology: RUTILE_GEOLOGY,
    sources: ['meagher1979', 'hom-rutile', 'warr2021'],
  }
}

// SHA-256 of the bundled gypsum.cif text (LF, 8924 bytes). Precomputed so the
// synchronous bundled-record builder carries the same checksum the async
// importer would derive; verified against sha256Hex(BUNDLED_GYPSUM_CIF) in tests.
const GYPSUM_SHA256 = '7974b03dd8eecddb694edab459a1e808ee4b5f8515b78cd42410cd98c8528b3b'

export function buildGypsumRecord(): MineralRecord {
  const result = parseCif(gypsumCifText, 'Bundled gypsum reference CIF')
  if (!result.structure) {
    throw new Error(`Bundled gypsum CIF failed validation: ${result.report.errors.join('; ')}`)
  }
  const structure = result.structure
  structure.provenance = {
    // The classifier returns unknown for this file; the override is explicit and
    // disclosed in detail rather than presented as a classifier result.
    kind: 'experimental',
    source: 'COD 2300258 · IUCr Journals',
    referenceId: 'henry2009',
    detail:
      'Henry, Weller & Wilson (2009), Journal of Applied Crystallography 42, 1176–1188 — Rietveld refinement of neutron powder diffraction data on nondeuterated gypsum, C 1 2/c 1 (#15), monoclinic, Z = 4. CIF retrieved from the Crystallography Open Database (COD 2300258), whose data were provided by IUCr Journals; bundled copy is COD revision 176809 dated 2016-02-21. The provenance classifier returns unknown for this file: it carries no _diffrn_* tag, no _refine_ls_* factor and no _exptl_crystal_density_* tag, so no diffraction or computational metadata is detected from the file itself. The curated record overrides that result to experimental on the documented neutron-diffraction evidence in the CIF header and _pd_* tags, and the override is disclosed here rather than hidden. _cell_measurement_temperature records 300 K, but the parser reads conditions only from _diffrn_ambient_temperature and _diffrn_ambient_pressure; neither tag is present, so conditions is left null and the 300 K measurement temperature is not carried into the curated record. No pressure is reported. _chemical_name_common records Gypsum, but the parser reads the mineral name only from _chemical_name_mineral, which is absent, so meta.mineralName is null and the curated name is supplied by the record builder. _chemical_formula_sum is "Ca H4 O6 S", which the app canonicalizer renders as CaH4SO6; that is not the conventional mineral formula and is not presented as one. The record uses CaSO4·2H2O from _chemical_formula_moiety "CaSO4.2H2O". The Formula component renders the stored formula as written, so the interface shows CaSO4·2H2O with the hydrate notation intact; the parsed composition Ca S O₆ H₄ is used only for molar mass, weight fractions and the element cards. No density is reported: 2.30576 g/cm³ is derived from Z = 4, M = 172.164 g/mol for CaSO4·2H2O and the reported V = 495.95 Å³, and is not a reported measurement. All seven sites, including H6 and H7, carry occupancy 1.0 and anisotropic Uij as refined; there is no Wyckoff column and no _chemical_compound_source tag, so Wyckoff letters are null and no natural or synthetic sample origin is asserted. The published bond and angle geometry is reproduced within the stated standard uncertainties except the near-linear S–Ca–S and Ca–S–Ca angles: published 179.3442(28)°, computed 179.3678°, a deviation of 0.0236° (about 8 standard uncertainties), attributable to the four- and five-decimal coordinate rounding in the deposited file. Ca–S (3.1435 Å) and Ca–Ca (4.0461 Å) contacts satisfy the geometric covalent-radius bond criterion and remain in the bond list; they are not ligands of the CaO8 polyhedra. The citation, DOI and page range are transcribed from the _journal_* tags and have not been independently resolved against the publisher. The separate gypsum-I-5000039 determination (I 1 2/c 1, five sites, no located hydrogen positions) is a parser regression fixture only; none of its values are used here.',
    fileName: 'gypsum.cif',
    sha256: GYPSUM_SHA256,
    sourceId: '2300258',
    sourceUrl: codSourceUrl('2300258'),
    retrieved: extractRetrieved(gypsumCifText),
    imported: '2026-11-15',
    license: extractLicense(gypsumCifText),
  }
  return {
    schemaVersion: '1.0.0',
    id: 'gypsum',
    name: 'Gypsum',
    formula: 'CaSO4·2H2O',
    accent: GYPSUM_ACCENT,
    bundled: true,
    structure,
    properties: GYPSUM_PROPERTIES,
    raman: null,
    // No encyclopedic source was curated for gypsum. The block is absent rather
    // than a shell of empty strings; GeologyTab renders that state explicitly.
    geology: null,
    sources: ['henry2009'],
  }
}

// SHA-256 of the bundled pyrite.cif text (CRLF, 4618 bytes). Precomputed so the
// synchronous bundled-record builder carries the same checksum the async
// importer would derive; verified against sha256Hex(BUNDLED_PYRITE_CIF) in tests.
// These bytes are an extracted datablock, not a standalone publisher file: they
// are byte-identical to [6072, 10690) of j-55-01572-sup8.cif.
const PYRITE_SHA256 = '218c4c99d66682ecd162eba949e8c2ec062091bf4393bab3fff85038259415d2'

// The 353526-byte original stays outside the application bundle: it is two orders
// of magnitude larger than every other bundled CIF, and parseCif reads only the
// first datablock, which in that file is the empty narrative block. Its identity,
// checksum and exact byte range are carried here so the relationship is not lost.
const PYRITE_ORIGINAL_SHA256 = '9650df5dfc6bf7ff094de2deadbef4e874076bf2d6bb7608bae3156cf6d23f28'
const PYRITE_ORIGINAL_URL =
  'https://pmc.ncbi.nlm.nih.gov/articles/instance/9721321/bin/j-55-01572-sup8.cif'

export function buildPyriteRecord(): MineralRecord {
  const result = parseCif(pyriteCifText, 'Bundled pyrite reference CIF')
  if (!result.structure) {
    throw new Error(`Bundled pyrite CIF failed validation: ${result.report.errors.join('; ')}`)
  }
  const structure = result.structure
  structure.provenance = {
    kind: 'experimental',
    source: 'McDougall et al. (2022) · GSAS-II Rietveld, NEW5minmill phase_0',
    referenceId: 'mcdougall2022',
    detail:
      'McDougall, Hibberd, Tong, Neville, Peterson & Didier (2022), Journal of Applied Crystallography 55, 1572–1582, DOI 10.1107/S1600576722009888 — Rietveld refinement of laboratory X-ray powder diffraction data in GSAS-II (Toby & Von Dreele 2013). The bundled file is an extracted datablock, data_NEW5minmill_phase_0, taken byte-for-byte from the publisher supplementary CIF j-55-01572-sup8.cif (supplement DOI 10.1107/S1600576722009888/vb5042sup8.cif). It is not an original standalone publisher file. The original carries eight datablocks (_publ, _overall, _phase_0 pyrite, _phase_2 albite, _phase_4 pyrrhotite-4M, _phase_1 quartz, _phase_3 rutile, _pwd_0) and is 353526 bytes with SHA-256 ' +
      PYRITE_ORIGINAL_SHA256 +
      '; the extracted derivative is bytes [6072, 10690) of that file, lines 189–330, 4618 bytes with SHA-256 ' +
      PYRITE_SHA256 +
      ', and the slice was verified byte-identical to the derivative. The original is retained outside the application bundle because parseCif reads only the first datablock, which in that file is the empty narrative block, and because its size is far outside the bundled-CIF convention; its URL, filename, byte size, checksum and datablock byte range are recorded here so the source-to-derivative relationship is preserved. Experimental conditions and refinement statistics come from the _overall and _pwd_0 datablocks of that same original, which the extraction does not carry: Co Kα radiation with the two-row doublet Kα₁ = 1.78892 Å (weight 1.0) and Kα₂ = 1.79278 Å (weight 0.5), against the single nominal wavelength 1.7891 Å quoted in the paper text; T = 300 K and P = 100 kPa; 1184 reflections; Rwp = 0.09317, Rp = 0.07083, Rexp = 0.04032 and goodness of fit = 2.319 for the whole five-phase refinement; and RF = 0.02912 for the pyrite phase alone, which is a per-phase residual and not the overall Rietveld residual. The starting model for pyrite was ICDD 04-014-3191 (Wu et al. 2004); it is the starting point, not the source of the refined values reported here. Only the pyrite coordinates and displacement parameters could be refined stably among the five phases. Occupancies are fixed at 1.000 and were not refined: the authors consider XRD insensitive to the Co, Ni and As substitutions present, so pure end-member phase compositions were used for quantitative phase analysis. The structural model is therefore an ideal FeS2 end-member refined from a real, predominantly pyrite concentrate, and no compositional correction is invented. The specimen was a multiphase flotation concentrate from pyrite–quartz–albite gneiss at Pyrite Hill, Thackaringa mine, Broken Hill, New South Wales, Australia, collected in February 2019 and ball-milled for five minutes in a tungsten-carbide jar. The reported concentrate composition is pyrite 80.29(27) wt%, albite 9.12 wt%, quartz 5.80 wt%, pyrrhotite-4M 4.13 wt% and rutile 0.65 wt%; the ~20 % pyrite figure quoted for the deposit refers to the raw ore, not to this concentrate. It is a multiphase ore concentrate, not a pure specimen. WD-XRF gives the molar ratio Fe:Co:Ni = 0.987(8):0.012(10):0.002(4). Co-for-Fe substitution is established; Ni-for-Fe and As-for-S substitution are possible, not established; PbS and Y impurities are possible only; and W contamination from the tungsten-carbide milling jar is noted. Neutron powder data were attempted but were unusable, so this is an X-ray determination only. The article metadata records the detector as PIXcel1D in reflection–transmission geometry while the paper text describes a point detector; that difference is disclosed rather than reconciled. The datablock carries _pd_block_id 2021-08-04T18:39|NEW5minmill|phase_0|McDougallHamish, which is the refinement timestamp, not the retrieval date. Parser limitations, all disclosed rather than worked around: the file reports _cell_measurement_temperature 300 but no _diffrn_ambient_temperature or _diffrn_ambient_pressure, so structure.conditions is null and the 300 K / 100 kPa conditions are curated here from the publication instead; it reports _atom_site_U_iso_or_equiv (Uiso(Fe) = 0.0079(3) Å², Uiso(S) = 0.0097(3) Å²) and _atom_site_adp_type Uiso, which the parser does not map, so sites[].uij stays null and no anisotropic displacement parameter is invented; it has no _atom_site_Wyckoff_symbol column, so sites[].wyckoff stays null and the Wyckoff positions Fe1 4a and S2 8c are curated here from the reported multiplicities and coordinates; _chemical_compound_source is present but set to ?, so the file asserts no sample origin and the specimen description above comes from the publication, not from the CIF; _exptl_crystal_density_meas is ?, so densityMeasured is null and only the diffraction density 5.0054 is reported. The refined cell a = b = c = 5.419730(29) Å, V = 159.1963(26) Å³, P a -3 (#205), cubic, Z = 4, is kept as reported; the Handbook of Mineralogy cell a = 5.4179 Å is a different determination and is never substituted for it. The app recomputes 5.00531 g/cm³ from Z = 4, M = 119.965 g/mol and V = 159.1963 Å³, which agrees with the reported diffraction density to 0.002 % relative. The published geometry is reproduced: Fe–S 2.26580(16) Å (computed 2.26579 Å) and the S–S dumbbell 2.1528(7) Å (computed 2.15287 Å). The derivative carries no header licence statement and no retrieval comment, so extractLicense and extractRetrieved both return undefined for it; the CC-BY terms of the parent open-access publication are carried on this provenance instead, and the retrieval date is the actual acquisition date. No spectroscopy is taken from this source, so raman is null.',
    fileName: 'pyrite.cif',
    sha256: PYRITE_SHA256,
    sourceId: 'NEW5minmill_phase_0',
    sourceUrl: PYRITE_ORIGINAL_URL,
    retrieved: '2026-11-15',
    imported: '2026-11-16',
    license:
      'CC-BY — Creative Commons Attribution Licence of the parent publication (McDougall et al. 2022, J. Appl. Cryst. 55, 1572–1582). The extracted datablock itself carries no header licence statement.',
  }
  return {
    schemaVersion: '1.0.0',
    id: 'pyrite',
    name: 'Pyrite',
    formula: 'FeS2',
    accent: PYRITE_ACCENT,
    bundled: true,
    structure,
    properties: PYRITE_PROPERTIES,
    raman: null,
    geology: PYRITE_GEOLOGY,
    sources: ['mcdougall2022', 'hom-pyrite', 'warr2021'],
  }
}

// SHA-256 of the bundled forsterite.cif text (LF, 2490 bytes). Precomputed so the
// synchronous bundled-record builder carries the same checksum the async
// importer would derive; verified against sha256Hex(BUNDLED_FORSTERITE_CIF) in tests.
const FORSTERITE_SHA256 = '550b8c89c617267d39e7cb6a07fe6f55cd2343453c1c45ec77738bf6fd25d9cd'

export function buildForsteriteRecord(): MineralRecord {
  const result = parseCif(forsteriteCifText, 'Bundled forsterite reference CIF')
  if (!result.structure) {
    throw new Error(`Bundled forsterite CIF failed validation: ${result.report.errors.join('; ')}`)
  }
  const structure = result.structure
  structure.provenance = {
    kind: 'experimental',
    source: 'COD 9000319 · AMCSD 0000328',
    referenceId: 'smyth1973',
    detail:
      'Smyth & Hazen (1973), American Mineralogist 58, 588–593 — single-crystal X-ray refinement of pure synthetic forsterite at 25 °C, Pbnm (#62, orthorhombic, Hall -P 2c 2ab), Z = 4, a = 4.756 Å, b = 10.207 Å, c = 5.980 Å, reported V = 290.296 Å³. CIF retrieved from the Crystallography Open Database (COD 9000319), originally from the American Mineralogist Crystal Structure Database (AMCSD 0000328); bundled copy is COD revision 303136 dated 2025-11-01. This is the forsterite "T = 25 C" end-member determination, not the natural manganoan hortonolite studied in the same paper; COD 9000535 is not used. The specimen is synthetic forsterite grown from a melt by the Crystal Products Division, Union Carbide Corporation, supplied by A. Duba, with 0.16 wt% MnO trace impurity (publication Table 1); _chemical_compound_source records "Synthetic". The provenance classifier returns experimental on the diffraction metadata (_diffrn_ambient_temperature 298.15, _exptl_crystal_density_diffrn 3.219), with no override. _diffrn_ambient_temperature 298.15 is parsed into conditions ("T = 298.15 K"); the file carries no _diffrn_ambient_pressure tag, so no pressure is inferred. The file has no _atom_site_occupancy column, so the parser defaults every site to occupancy 1.000; that is an assumed default, not a reported measurement. It reports only _atom_site_U_iso_or_equiv (Mg1 0.00329, Mg2 0.00279, Si 0.00101, O1 0.00342, O2 0.00304, O3 0.00342 Å²), which the parser does not read: sites[].uij stays null and no anisotropic tensor is invented; the six isotropic values survive in rawCif and are carried here as curated metadata, equal to the publication B factors 0.26(1), 0.22(1), 0.08(1), 0.27(2), 0.24(2), 0.27(2) Å² divided by 8π² (Table 4). There is no Wyckoff or symmetry-multiplicity column, so sites[].wyckoff stays null; the assignments Mg1 4a, Mg2/Si/O1/O2 4c, O3 8d are curated for the Pbnm setting, not read from the bytes. The publication reports final R = 0.048 (Table 2, 956 observations I > 2σ); the CIF carries no _refine_ls_R_factor tag, so R is curated from the publication, never asserted from the file. The publication footnote gives cell-parameter esds of about one part per thousand; the CIF carries no parenthetical esds, so none are invented. _exptl_crystal_density_diffrn 3.219 is the reported diffraction density; the app recomputes 3.2191 g/cm³ from Z = 4 and Mg2SiO4 (M = 140.691 g/mol). There is no _exptl_crystal_density_meas tag, so densityMeasured is null. _chemical_formula_sum "Mg2 O4 Si" canonicalizes to Mg2SiO4. The handbook "synthetic" cell (a = 4.7540 Å, b = 10.1971 Å, c = 5.9806 Å) and its D(meas.) 3.275 / D(calc.) 3.271 are curated separately in FORSTERITE_PROPERTIES and are never substituted for these diffraction values. No spectroscopy is taken from this source, so raman is null.',
    fileName: 'forsterite.cif',
    sha256: FORSTERITE_SHA256,
    sourceId: '9000319',
    sourceUrl: codSourceUrl('9000319'),
    retrieved: extractRetrieved(forsteriteCifText),
    imported: '2026-11-16',
    license: extractLicense(forsteriteCifText),
  }
  return {
    schemaVersion: '1.0.0',
    id: 'forsterite',
    name: 'Forsterite',
    formula: 'Mg2SiO4',
    accent: FORSTERITE_ACCENT,
    bundled: true,
    structure,
    properties: FORSTERITE_PROPERTIES,
    raman: null,
    geology: FORSTERITE_GEOLOGY,
    sources: ['smyth1973', 'hom-forsterite', 'warr2021'],
  }
}

// SHA-256 of the bundled grossular.cif text (LF, 4037 bytes). Precomputed so the
// synchronous bundled-record builder carries the same checksum the async
// importer would derive; verified against sha256Hex(BUNDLED_GROSSULAR_CIF) in tests.
const GROSSULAR_SHA256 = '8871e6b800ee64ea1ec4c1c04ea746ac463b6a367283357981a6539f6ecf94c8'

export function buildGrossularRecord(): MineralRecord {
  const result = parseCif(grossularCifText, 'Bundled grossular reference CIF')
  if (!result.structure) {
    throw new Error(`Bundled grossular CIF failed validation: ${result.report.errors.join('; ')}`)
  }
  const structure = result.structure
  structure.provenance = {
    kind: 'experimental',
    source: 'COD 9000439 · AMCSD 0000450',
    referenceId: 'meagher1975',
    detail:
      'Meagher (1975), American Mineralogist 60, 218–228, "The crystal structures of pyrope and grossularite at elevated temperatures" — single-crystal X-ray intensity data refined at 25 °C for a near-end-member grossularite with space-group symmetry Ia3d. CIF retrieved from the Crystallography Open Database (COD 9000439), originally from the American Mineralogist Crystal Structure Database (AMCSD 0000450); bundled copy is COD revision 291269 dated 2024-04-18. This is the grossular "T = 25 deg C" datablock, not the pyrope determination in the same paper, and not COD 9000236 (an idealized-formula entry that hides approximately 2.5 % Fe3+) or COD 9000622 (not primary-verified); neither alternative is used. The publication Table 1 specimen is a grossularite from Asbestos, Quebec, with the analysed composition Ca2.96 Mg0.04 Al1.95 Ti0.05 Si3 O12 and a calculated density of 3.62 g/cm³ for that composition; the entry states that this near-end-member crystal is the one used by Novak & Gibbs (1971). That specimen analysis is disclosed here but is not the record composition: _chemical_formula_sum "Al2 Ca3 O12 Si3" canonicalizes to the ideal Ca3Al2Si3O12, and the file carries no _chemical_compound_source tag, so the CIF itself asserts no sample origin. The provenance classifier returns experimental on the diffraction metadata (_diffrn_ambient_temperature 298.15, _exptl_crystal_density_diffrn 3.600), with no override. _diffrn_ambient_temperature 298.15 is parsed into conditions ("T = 298.15 K"); the file carries no _diffrn_ambient_pressure tag, so no pressure is inferred. The cell a = b = c = 11.846 Å, α = β = γ = 90°, V = 1662.322 Å³, Ia-3d (#230, Hall -I 4bd 2c 3), Z = 8 is kept as reported; the publication gives a = 11.845(2) Å at 25 °C, which differs in the last digit and is disclosed rather than reconciled, and the CIF carries no parenthetical esds, so none are invented. The four listed sites Ca (0.12500, 0, 0.25), Al (0, 0, 0), Si (0, 0.25, 0.375) and O (0.03800, 0.04470, 0.65120) expand to 160 atoms per cell: Ca24 Al16 Si24 O96 = 8 × Ca3Al2Si3O12. The file has no _atom_site_occupancy column, so the parser defaults every site to occupancy 1.000; that is an assumed default, not a reported measurement. It has no _atom_site_Wyckoff_symbol or _atom_site_symmetry_multiplicity column, so sites[].wyckoff stays null; the assignments Ca 24c, Al 16a, Si 24d and O 96h are curated for the Ia-3d setting, not read from the bytes. The anisotropic loop covers Ca, Si and O only (12 values, reproducing the publication’s β_ij × 10^−5 multiplied by a²/2π² = 7.1091 × 10^−5 in 12 of 12 components), so Ca, Si and O carry uij tensors; Al appears only in the site loop with _atom_site_U_iso_or_equiv 0.00507 Å², so sites[].uij stays null for Al and no anisotropic tensor is invented for it. The publication refined the octahedral-site atom isotropically in its final cycles (Table 2: Ca B = 0.37(9), Al 0.39(10), Si 0.40(6), O 0.30(11) Å²); the CIF’s Al Uiso 0.00507 is kept as the file states it and is not converted to or from that B. The publication reports a weighted residual wR = 0.024 (Table 2); the CIF carries no _refine_ls_wR_factor or _refine_ls_R_factor tag, so wR is curated from the publication and never asserted from the file. _exptl_crystal_density_diffrn 3.600 is the diffraction density reported by the file; the app recomputes 3.5997 g/cm³ from Z = 8 and Ca3Al2Si3O12 (M = 450.441 g/mol). There is no _exptl_crystal_density_meas tag, so densityMeasured is null. The 96 listed symmetry operations are closed, contain the identity and match the library operation set for Ia-3d. The handbook cell (a = 11.851 Å) and its D(meas.) / D(calc.) 3.594 are curated separately in GROSSULAR_PROPERTIES and are never substituted for these diffraction values. No spectroscopy is taken from this source, so raman is null.',
    fileName: 'grossular.cif',
    sha256: GROSSULAR_SHA256,
    sourceId: '9000439',
    sourceUrl: codSourceUrl('9000439'),
    retrieved: extractRetrieved(grossularCifText),
    imported: '2026-11-18',
    license: extractLicense(grossularCifText),
  }
  return {
    schemaVersion: '1.0.0',
    id: 'grossular',
    name: 'Grossular',
    formula: 'Ca3Al2Si3O12',
    accent: GROSSULAR_ACCENT,
    bundled: true,
    structure,
    properties: GROSSULAR_PROPERTIES,
    raman: null,
    geology: GROSSULAR_GEOLOGY,
    sources: ['meagher1975', 'hom-grossular', 'warr2021'],
  }
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b)
}

// When the CIF carries no _chemical_formula_sum, derive the formula unit from
// occupancy-weighted cell contents divided by Z, reducing to smallest integers.
// Non-integer stoichiometry (disorder) is surfaced as a warning, never hidden.
export function deriveFormula(
  s: StructureData,
  formulaSum: string | null,
): { formula: string; warning: string | null } {
  if (formulaSum && formulaSum.trim()) {
    return { formula: canonicalFormula(formulaSum.replace(/\s+/g, '')), warning: null }
  }
  const contents = cellContents(s.atoms)
  const z = s.z && s.z > 0 ? s.z : 1
  const per = contents.map((c) => ({ element: c.element, count: c.count / z }))
  const isInteger = per.every((p) => Math.abs(p.count - Math.round(p.count)) < 0.02)
  if (isInteger) {
    const rounded = per
      .map((p) => ({ element: p.element, count: Math.round(p.count) }))
      .filter((p) => p.count > 0)
    const g = rounded.reduce((acc, p) => gcd(acc, p.count), rounded[0]?.count ?? 1) || 1
    const str = rounded
      .map((p) => (p.count / g !== 1 ? `${p.element}${p.count / g}` : p.element))
      .join('')
    return { formula: canonicalFormula(str), warning: null }
  }
  const str = per.map((p) => `${p.element}${Number(p.count.toFixed(3))}`).join('')
  return {
    formula: canonicalFormula(str),
    warning:
      'Chemical formula absent from the CIF; derived occupancy-weighted contents have non-integer stoichiometry (disorder or partial occupancy).',
  }
}

export async function recordFromCif(
  text: string,
  fileName: string,
): Promise<{ record: MineralRecord | null; errors: string[]; warnings: string[]; info: string[] }> {
  const result = parseCif(text, fileName)
  if (!result.structure) {
    return { record: null, errors: result.report.errors, warnings: result.report.warnings, info: result.report.info }
  }
  const s = result.structure
  const name =
    result.meta.mineralName?.trim() ||
    fileName.replace(/\.cif$/i, '').replace(/[_-]+/g, ' ') ||
    `Imported ${s.spaceGroupName}`
  const { formula, warning } = deriveFormula(s, result.meta.formulaSum)
  const warnings = [...result.report.warnings]
  if (warning) warnings.push(warning)
  const sha256 = await sha256Hex(text)
  s.provenance = {
    ...s.provenance,
    fileName,
    sha256,
    imported: new Date().toISOString().slice(0, 10),
    retrieved: extractRetrieved(text),
  }
  const id = `imported-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
  const record: MineralRecord = {
    schemaVersion: '1.0.0',
    id,
    name,
    formula,
    accent: '#c084fc',
    bundled: false,
    structure: s,
    properties: null,
    raman: null,
    geology: null,
    sources: [],
  }
  return { record, errors: [], warnings, info: result.report.info }
}