import type { GeologyInfo, MineralProperties, RamanDataset } from '../types/mineral'
import { BERYL_ACCENT, BERYL_GEOLOGY, BERYL_PROPERTIES } from './beryl'
import { CALCITE_ACCENT, CALCITE_GEOLOGY, CALCITE_PROPERTIES } from './calcite'
import { HALITE_ACCENT, HALITE_GEOLOGY, HALITE_PROPERTIES } from './halite'
import { QUARTZ_ACCENT, QUARTZ_GEOLOGY, QUARTZ_PROPERTIES, QUARTZ_RAMAN } from './quartz'
import { RUTILE_ACCENT, RUTILE_GEOLOGY, RUTILE_PROPERTIES } from './rutile'
import { GYPSUM_ACCENT, GYPSUM_PROPERTIES } from './gypsum'
import { PYRITE_ACCENT, PYRITE_GEOLOGY, PYRITE_PROPERTIES } from './pyrite'
import { FORSTERITE_ACCENT, FORSTERITE_GEOLOGY, FORSTERITE_PROPERTIES } from './forsterite'
import { GROSSULAR_ACCENT, GROSSULAR_GEOLOGY, GROSSULAR_PROPERTIES } from './grossular'

// Application-level curated content that is not a property of a single structure
// determination: display identity, physical/optical properties, spectra and
// encyclopedic geology. Kept browser-safe (no src/db import) so the projection
// adapter can run in either runtime.
export interface CuratedOverlay {
  recordId: string
  name: string
  formula: string
  accent: string
  bundled: boolean
  properties: MineralProperties | null
  raman: RamanDataset | null
  geology: GeologyInfo | null
  sources: string[]
}

// Duplicated deliberately against buildQuartzRecord(): the compatibility oracle
// compares two independent copies, so a silent edit to either one fails the test.
export const QUARTZ_OVERLAY: CuratedOverlay = {
  recordId: 'quartz-alpha',
  name: 'α-Quartz',
  formula: 'SiO2',
  accent: QUARTZ_ACCENT,
  bundled: true,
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

// Duplicated deliberately against buildHaliteRecord(), for the same reason as
// QUARTZ_OVERLAY: the compatibility oracle compares two independent copies.
// Halite has no curated Raman dataset, so raman stays null rather than empty.
export const HALITE_OVERLAY: CuratedOverlay = {
  recordId: 'halite',
  name: 'Halite',
  formula: 'NaCl',
  accent: HALITE_ACCENT,
  bundled: true,
  properties: HALITE_PROPERTIES,
  raman: null,
  geology: HALITE_GEOLOGY,
  sources: ['finger1978', 'hom-halite', 'warr2021'],
}

// Duplicated deliberately against buildCalciteRecord(), for the same reason as
// QUARTZ_OVERLAY: the compatibility oracle compares two independent copies.
// Calcite has no curated Raman dataset, so raman stays null rather than empty.
export const CALCITE_OVERLAY: CuratedOverlay = {
  recordId: 'calcite',
  name: 'Calcite',
  formula: 'CaCO3',
  accent: CALCITE_ACCENT,
  bundled: true,
  properties: CALCITE_PROPERTIES,
  raman: null,
  geology: CALCITE_GEOLOGY,
  sources: ['markgraf1985', 'hom-calcite', 'warr2021'],
}

// Duplicated deliberately against buildBerylRecord(), for the same reason as
// QUARTZ_OVERLAY: the compatibility oracle compares two independent copies.
// Beryl has no curated Raman dataset, so raman stays null rather than empty.
export const BERYL_OVERLAY: CuratedOverlay = {
  recordId: 'beryl',
  name: 'Beryl',
  formula: 'Be3Al2Si6O18',
  accent: BERYL_ACCENT,
  bundled: true,
  properties: BERYL_PROPERTIES,
  raman: null,
  geology: BERYL_GEOLOGY,
  sources: ['hazen1986', 'hom-beryl', 'warr2021'],
}

// Duplicated deliberately against buildRutileRecord(), for the same reason as
// QUARTZ_OVERLAY: the compatibility oracle compares two independent copies.
// Rutile has no curated Raman dataset, so raman stays null rather than empty.
export const RUTILE_OVERLAY: CuratedOverlay = {
  recordId: 'rutile',
  name: 'Rutile',
  formula: 'TiO2',
  accent: RUTILE_ACCENT,
  bundled: true,
  properties: RUTILE_PROPERTIES,
  raman: null,
  geology: RUTILE_GEOLOGY,
  sources: ['meagher1979', 'hom-rutile', 'warr2021'],
}

// Duplicated deliberately against buildGypsumRecord(), for the same reason as
// QUARTZ_OVERLAY: the compatibility oracle compares two independent copies.
// Gypsum has no curated Raman dataset and no encyclopedic source was consulted,
// so raman and geology stay null rather than empty. The formula is the
// conventional moiety formula; without this overlay the projection would fall
// back to deriveFormula and canonicalize the CIF sum to CaH4SO6.
export const GYPSUM_OVERLAY: CuratedOverlay = {
  recordId: 'gypsum',
  name: 'Gypsum',
  formula: 'CaSO4·2H2O',
  accent: GYPSUM_ACCENT,
  bundled: true,
  properties: GYPSUM_PROPERTIES,
  raman: null,
  geology: null,
  sources: ['henry2009'],
}

// Duplicated deliberately against buildPyriteRecord(), for the same reason as
// QUARTZ_OVERLAY: the compatibility oracle compares two independent copies.
// Pyrite has no curated Raman dataset, so raman stays null rather than empty.
export const PYRITE_OVERLAY: CuratedOverlay = {
  recordId: 'pyrite',
  name: 'Pyrite',
  formula: 'FeS2',
  accent: PYRITE_ACCENT,
  bundled: true,
  properties: PYRITE_PROPERTIES,
  raman: null,
  geology: PYRITE_GEOLOGY,
  sources: ['mcdougall2022', 'hom-pyrite', 'warr2021'],
}

// Duplicated deliberately against buildForsteriteRecord(), for the same reason as
// QUARTZ_OVERLAY: the compatibility oracle compares two independent copies.
// Forsterite has no curated Raman dataset, so raman stays null rather than empty.
export const FORSTERITE_OVERLAY: CuratedOverlay = {
  recordId: 'forsterite',
  name: 'Forsterite',
  formula: 'Mg2SiO4',
  accent: FORSTERITE_ACCENT,
  bundled: true,
  properties: FORSTERITE_PROPERTIES,
  raman: null,
  geology: FORSTERITE_GEOLOGY,
  sources: ['smyth1973', 'hom-forsterite', 'warr2021'],
}

// Duplicated deliberately against buildGrossularRecord(), for the same reason as
// QUARTZ_OVERLAY: the compatibility oracle compares two independent copies.
// Grossular has no curated Raman dataset, so raman stays null rather than empty.
export const GROSSULAR_OVERLAY: CuratedOverlay = {
  recordId: 'grossular',
  name: 'Grossular',
  formula: 'Ca3Al2Si3O12',
  accent: GROSSULAR_ACCENT,
  bundled: true,
  properties: GROSSULAR_PROPERTIES,
  raman: null,
  geology: GROSSULAR_GEOLOGY,
  sources: ['meagher1975', 'hom-grossular', 'warr2021'],
}