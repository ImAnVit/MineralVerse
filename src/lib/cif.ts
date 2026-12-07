import type {
  CifSite,
  CrystalSystem,
  Lattice,
  Quantity,
  ReportedGeometryRow,
  ReportedSiteQuantities,
  StructureData,
  UnitCellAtom,
  ValidationReport,
} from '../types/mineral'
import { KNOWN_ELEMENTS } from './chemistry'
import {
  parseSymop,
  applySymop,
  fracClose,
  resolveSpaceGroup,
  type SymOp,
} from './symmetry'
import { validateConsistency } from './validate'
import { classifyProvenance, codSourceUrl, extractLicense } from './provenance'

export { parseSymop } from './symmetry'

// Thresholds that decide whether the parser emits a finding. Exported so a
// persisted validation run can freeze the exact set that produced it.
export const PARSER_TOLERANCES = {
  cell_dimension_warn_angstrom: 1000,
  frac_dedup_tol: 0.005,
  large_cell_atom_warn: 2000,
  cell_volume_rel_warn: 0.01,
} as const

const TOL = PARSER_TOLERANCES

interface CifBlock {
  name: string
  items: Record<string, string>
  loops: { tags: string[]; rows: string[][] }[]
}

function tokenize(text: string): string[] {
  const tokens: string[] = []
  const lines = text.split(/\r?\n/)
  let inBlock = false
  let blockLines: string[] = []

  for (const line of lines) {
    if (inBlock) {
      if (line.startsWith(';')) {
        tokens.push(blockLines.join('\n').trim())
        blockLines = []
        inBlock = false
      } else {
        blockLines.push(line)
      }
      continue
    }
    if (line.startsWith(';')) {
      inBlock = true
      blockLines = [line.slice(1)]
      continue
    }
    let i = 0
    while (i < line.length) {
      const ch = line[i]
      if (ch === '#') break
      if (/\s/.test(ch)) {
        i++
        continue
      }
      if (ch === "'" || ch === '"') {
        const close = line.indexOf(ch, i + 1)
        if (close === -1) {
          tokens.push(line.slice(i + 1))
          i = line.length
        } else {
          tokens.push(line.slice(i + 1, close))
          i = close + 1
        }
        continue
      }
      let j = i
      while (j < line.length && !/\s/.test(line[j]) && line[j] !== '#' && line[j] !== "'" && line[j] !== '"') j++
      tokens.push(line.slice(i, j))
      i = j
    }
  }
  return tokens
}

function parseBlocks(tokens: string[]): CifBlock[] {
  const blocks: CifBlock[] = []
  let current: CifBlock | null = null
  let i = 0
  while (i < tokens.length) {
    const t = tokens[i]
    if (t.startsWith('data_')) {
      current = { name: t.slice(5), items: {}, loops: [] }
      blocks.push(current)
      i++
    } else if (t === 'loop_' && current) {
      i++
      const tags: string[] = []
      while (i < tokens.length && tokens[i].startsWith('_')) tags.push(tokens[i++])
      const values: string[] = []
      while (
        i < tokens.length &&
        !tokens[i].startsWith('_') &&
        !tokens[i].startsWith('data_') &&
        tokens[i] !== 'loop_'
      ) {
        values.push(tokens[i++])
      }
      const rows: string[][] = []
      if (tags.length > 0) {
        for (let r = 0; r + tags.length <= values.length; r += tags.length) {
          rows.push(values.slice(r, r + tags.length))
        }
      }
      current.loops.push({ tags, rows })
    } else if (t.startsWith('_') && current) {
      const tag = t
      const value = i + 1 < tokens.length ? tokens[i + 1] : '?'
      current.items[tag] = value
      i += 2
    } else {
      i++
    }
  }
  return blocks
}

function findValue(block: CifBlock, ...names: string[]): string | null {
  for (const n of names) {
    if (block.items[n] !== undefined) return block.items[n]
    for (const loop of block.loops) {
      const idx = loop.tags.indexOf(n)
      if (idx >= 0 && loop.rows.length === 1) return loop.rows[0][idx]
    }
  }
  return null
}

function findLoop(block: CifBlock, required: string[]): { tags: string[]; rows: string[][] } | null {
  for (const loop of block.loops) {
    if (required.every((t) => loop.tags.includes(t))) return loop
  }
  return null
}

export function parseCifNumber(raw: string | null): number | null {
  if (raw === null) return null
  const s = raw.trim()
  if (s === '?' || s === '.' || s === '') return null
  const m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)(?:\(\d+\))?$/.exec(s)
  if (!m) return null
  const v = parseFloat(m[1])
  return Number.isFinite(v) ? v : null
}

// The parenthetical esd applies to the last decimal place of the mantissa, so
// an exponent scales the uncertainty exactly as it scales the value. Both CIF
// placements are accepted: 1.234(5)e2 and 1.234e2(5).
const CIF_QUANTITY_RE =
  /^([+-]?(?:\d+\.?\d*|\.\d+))(?:\((\d+)\))?([eE][+-]?\d+)?(?:\((\d+)\))?$/

export function parseCifQuantity(raw: string | null): Quantity {
  const empty: Quantity = {
    status: 'missing',
    value: null,
    unit: null,
    su: null,
    suKind: null,
    kind: 'ratio',
    literal: raw,
  }
  if (raw === null) return empty
  const s = raw.trim()
  if (s === '' || s === '?' || s === '.') return empty

  const m = CIF_QUANTITY_RE.exec(s)
  if (!m || (m[2] !== undefined && m[4] !== undefined)) return { ...empty, status: 'unknown' }

  const mantissa = m[1]
  const suDigits = m[2] ?? m[4] ?? null
  const expPart = m[3] ?? ''
  const dot = mantissa.indexOf('.')
  const decimals = dot === -1 ? 0 : mantissa.length - dot - 1
  const exp = expPart ? parseInt(expPart.slice(1), 10) : 0

  const value = parseFloat(mantissa + expPart)
  const su = suDigits === null ? null : Number(`${suDigits}e${exp - decimals}`)
  if (!Number.isFinite(value) || (su !== null && !Number.isFinite(su))) {
    return { ...empty, status: 'unknown' }
  }

  return {
    status: 'present',
    value,
    // The CIF tag, not the literal, carries the unit; numeric data items are
    // ratio-scale magnitudes unless the caller states otherwise.
    unit: null,
    su,
    suKind: su === null ? 'unspecified' : 'cif_parenthetical',
    kind: 'ratio',
    literal: raw,
  }
}

// Depositor-reported geometry: the values the refinement deposited in the
// _geom_bond/_geom_angle loops, with their parenthetical e.s.d.s when present.
// These are NOT the app's distance-criterion bonds; the labels and symmetry
// codes are kept verbatim so the two procedures stay distinguishable.
function reportedGeometryRows(
  block: CifBlock,
  labelTags: string[],
  valueTag: string,
  symmetryTags: string[],
): ReportedGeometryRow[] {
  const loop = findLoop(block, [...labelTags, valueTag])
  if (!loop) return []
  const idx = (t: string) => loop.tags.indexOf(t)
  const rows: ReportedGeometryRow[] = []
  for (const row of loop.rows) {
    const value = parseCifQuantity(row[idx(valueTag)])
    if (value.status !== 'present') continue
    rows.push({
      labels: labelTags
        .map((t) => row[idx(t)])
        .filter((s) => s !== undefined && s !== '?' && s !== '.'),
      value,
      symmetry: symmetryTags.map((t) => (idx(t) >= 0 ? (row[idx(t)] ?? '.') : '.')),
    })
  }
  return rows
}

export function systemFromNumber(n: number): CrystalSystem {
  if (n <= 2) return 'triclinic'
  if (n <= 15) return 'monoclinic'
  if (n <= 74) return 'orthorhombic'
  if (n <= 142) return 'tetragonal'
  if (n <= 167) return 'trigonal'
  if (n <= 194) return 'hexagonal'
  return 'cubic'
}

function normalizeHM(name: string): string {
  return name.replace(/\s+/g, '').replace(/_/g, '')
}

function systemFromName(name: string): CrystalSystem | null {
  const n = normalizeHM(name)
  if (/6/.test(n)) return 'hexagonal'
  if (/3/.test(n)) return 'trigonal'
  if (/4/.test(n)) return 'tetragonal'
  const dirs = n.replace(/^[PRICFAB]/, '').replace(/-/g, '').replace(/[123456]/g, (m) => (m === '1' ? '' : m))
  const symCount = (dirs.match(/[2m]/g) ?? []).length
  if (symCount >= 3) return 'orthorhombic'
  if (symCount >= 1) return 'monoclinic'
  return 'triclinic'
}

function extractElement(raw: string): string | null {
  const m = /^([A-Z][a-z]?)/.exec(raw.trim())
  if (!m) return null
  const sym = m[1]
  if (KNOWN_ELEMENTS.has(sym)) return sym
  if (sym === 'D') return 'H'
  return null
}

export interface CifParseResult {
  report: ValidationReport
  structure: StructureData | null
  meta: {
    mineralName: string | null
    formulaSum: string | null
    citation: string
    databaseCode: string | null
  }
}

export function parseCif(text: string, sourceLabel: string): CifParseResult {
  const report: ValidationReport = { errors: [], warnings: [], info: [] }
  const fail = (msg: string): CifParseResult => {
    report.errors.push(msg)
    return {
      report,
      structure: null,
      meta: { mineralName: null, formulaSum: null, citation: sourceLabel, databaseCode: null },
    }
  }

  let blocks: CifBlock[]
  try {
    blocks = parseBlocks(tokenize(text))
  } catch {
    return fail('The file could not be tokenized as CIF.')
  }
  if (blocks.length === 0) return fail('No data_ block found — this does not appear to be a CIF file.')
  if (blocks.length > 1) report.info.push(`File contains ${blocks.length} data blocks; the first (${blocks[0].name}) was used.`)
  const block = blocks[0]

  const a = parseCifNumber(findValue(block, '_cell_length_a'))
  const b = parseCifNumber(findValue(block, '_cell_length_b'))
  const c = parseCifNumber(findValue(block, '_cell_length_c'))
  const alpha = parseCifNumber(findValue(block, '_cell_angle_alpha')) ?? 90
  const beta = parseCifNumber(findValue(block, '_cell_angle_beta')) ?? 90
  const gamma = parseCifNumber(findValue(block, '_cell_angle_gamma')) ?? 90
  if (a === null || b === null || c === null) return fail('Missing or invalid unit-cell lengths (_cell_length_a/b/c).')
  if (a <= 0 || b <= 0 || c <= 0) return fail('Unit-cell lengths must be positive.')
  const maxLen = TOL.cell_dimension_warn_angstrom
  if (a > maxLen || b > maxLen || c > maxLen) {
    report.warnings.push('Unusually large cell dimension (> 1000 Å) — verify the file.')
  }
  for (const [name, v] of [['alpha', alpha], ['beta', beta], ['gamma', gamma]] as const) {
    if (v <= 0 || v >= 180) return fail(`Cell angle ${name} must be between 0 and 180°.`)
  }
  const lattice: Lattice = { a, b, c, alpha, beta, gamma }

  const hmRaw =
    findValue(block, '_space_group_name_H-M_alt', '_symmetry_space_group_name_H-M', '_space_group_name_H-M_ref') ?? ''
  const hallRaw =
    findValue(block, '_space_group_name_Hall', '_symmetry_space_group_name_Hall') ?? ''
  const itNumberRaw = parseCifNumber(findValue(block, '_space_group_IT_number', '_symmetry_Int_Tables_number'))
  const resolved = resolveSpaceGroup({ itNumber: itNumberRaw, hm: hmRaw || null, hall: hallRaw || null })
  const itNumber = resolved?.number ?? itNumberRaw
  const spaceGroupName = hmRaw || resolved?.hm || (itNumber !== null ? `Space group ${itNumber}` : 'P 1')
  let crystalSystem: CrystalSystem
  const cellSetting = findValue(block, '_symmetry_cell_setting', '_space_group_crystal_system')
  if (itNumber !== null && itNumber >= 1 && itNumber <= 230) {
    crystalSystem = systemFromNumber(itNumber)
  } else if (cellSetting && ['triclinic', 'monoclinic', 'orthorhombic', 'tetragonal', 'trigonal', 'hexagonal', 'cubic'].includes(cellSetting.toLowerCase())) {
    crystalSystem = cellSetting.toLowerCase() as CrystalSystem
    report.info.push('Crystal system taken from _symmetry_cell_setting; International Tables number not provided.')
  } else {
    const fromName = hmRaw ? systemFromName(hmRaw) : null
    crystalSystem = fromName ?? 'triclinic'
    report.warnings.push('Space group number not provided; crystal system inferred from the Hermann–Mauguin symbol.')
  }

  let symopExprs: string[] = []
  const symLoop = findLoop(block, ['_space_group_symop_operation_xyz']) ??
    findLoop(block, ['_symmetry_equiv_pos_as_xyz'])
  if (symLoop) {
    const idx = symLoop.tags.findIndex((t) =>
      t === '_space_group_symop_operation_xyz' || t === '_symmetry_equiv_pos_as_xyz')
    symopExprs = symLoop.rows.map((r) => r[idx]).filter((s) => s && s !== '?' && s !== '.')
  } else {
    const single = findValue(block, '_space_group_symop_operation_xyz', '_symmetry_equiv_pos_as_xyz')
    if (single) symopExprs = [single]
  }
  const ops: SymOp[] = []
  if (symopExprs.length > 0) {
    for (const expr of symopExprs) {
      const op = parseSymop(expr)
      if (!op) return fail(`Unsupported symmetry operation "${expr}" (only linear ±x/±y/±z terms with rational translations are supported).`)
      ops.push(op)
    }
    report.info.push(`${ops.length} symmetry operation${ops.length === 1 ? '' : 's'} applied.`)
  } else if (resolved) {
    symopExprs = resolved.operations
    for (const expr of symopExprs) {
      const op = parseSymop(expr)
      if (!op) return fail(`Generated symmetry operation "${expr}" for ${resolved.settingLabel} could not be parsed.`)
      ops.push(op)
    }
    report.info.push(`No symmetry operations in the CIF; generated ${ops.length} from ${resolved.settingLabel} (Hall ${resolved.hall}).`)
  } else {
    return fail('Space group could not be resolved and no symmetry operations were provided; symmetry expansion is not possible (refusing to assume P1).')
  }

  const atomLoop =
    findLoop(block, ['_atom_site_label', '_atom_site_fract_x', '_atom_site_fract_y', '_atom_site_fract_z'])
  if (!atomLoop || atomLoop.rows.length === 0) return fail('No atom sites found (_atom_site_label / _atom_site_fract_x/y/z).')
  const col = (tag: string) => atomLoop.tags.indexOf(tag)
  const iLabel = col('_atom_site_label')
  const iType = col('_atom_site_type_symbol')
  const iX = col('_atom_site_fract_x')
  const iY = col('_atom_site_fract_y')
  const iZ = col('_atom_site_fract_z')
  const iOcc = col('_atom_site_occupancy')
  const iWyck = col('_atom_site_Wyckoff_symbol')
  const iMult = col('_atom_site_symmetry_multiplicity')
  const iUiso = col('_atom_site_U_iso_or_equiv')

  const anisoLoop = findLoop(block, ['_atom_site_aniso_label', '_atom_site_aniso_U_11'])
  const anisoByLabel = new Map<string, [number, number, number, number, number, number]>()
  const anisoReportedByLabel = new Map<string, [Quantity, Quantity, Quantity, Quantity, Quantity, Quantity]>()
  if (anisoLoop) {
    const ai = (t: string) => anisoLoop.tags.indexOf(t)
    const uijTags = ['_atom_site_aniso_U_11', '_atom_site_aniso_U_22', '_atom_site_aniso_U_33', '_atom_site_aniso_U_12', '_atom_site_aniso_U_13', '_atom_site_aniso_U_23']
    for (const row of anisoLoop.rows) {
      const label = row[ai('_atom_site_aniso_label')]
      // The reported tuple uses the same U11, U22, U33, U12, U13, U23 order
      // as CifSite.uij, so numeric and deposited views stay aligned.
      anisoReportedByLabel.set(
        label,
        uijTags.map((t) => parseCifQuantity(row[ai(t)])) as [
          Quantity, Quantity, Quantity, Quantity, Quantity, Quantity,
        ],
      )
      const vals = uijTags.map((t) => parseCifNumber(row[ai(t)]))
      if (vals.every((v) => v !== null)) {
        anisoByLabel.set(label, vals as [number, number, number, number, number, number])
      }
    }
  }

  const sites: CifSite[] = []
  const atoms: UnitCellAtom[] = []
  let nextId = 0
  for (const row of atomLoop.rows) {
    const label = row[iLabel] ?? `site${sites.length + 1}`
    const typeRaw = iType >= 0 ? row[iType] : null
    const element = extractElement(typeRaw && typeRaw !== '?' && typeRaw !== '.' ? typeRaw : label)
    if (!element) return fail(`Unknown element symbol at site "${label}" (${typeRaw ?? label}).`)
    if (!typeRaw || typeRaw === '?' || typeRaw === '.') {
      report.info.push(`Element for site "${label}" derived from its label.`)
    }
    const x = parseCifNumber(row[iX])
    const y = parseCifNumber(row[iY])
    const z = parseCifNumber(row[iZ])
    if (x === null || y === null || z === null) return fail(`Invalid fractional coordinates at site "${label}".`)
    const occupancy = iOcc >= 0 ? parseCifNumber(row[iOcc]) ?? 1 : 1
    if (occupancy <= 0 || occupancy > 1) return fail(`Invalid occupancy (${occupancy}) at site "${label}".`)
    if (occupancy < 1) report.warnings.push(`Site "${label}" has partial occupancy (${occupancy}); rendered at full sphere size.`)
    const wyckoff = iWyck >= 0 && row[iWyck] !== '?' && row[iWyck] !== '.' ? row[iWyck] : null
    const declaredMult = iMult >= 0 ? parseCifNumber(row[iMult]) : null

    const fract: [number, number, number] = [x - Math.floor(x), y - Math.floor(y), z - Math.floor(z)]
    const expanded: [number, number, number][] = []
    for (const op of ops) {
      const p = applySymop(op, fract)
      if (!expanded.some((q) => fracClose(p, q, TOL.frac_dedup_tol))) expanded.push(p)
    }
    if (declaredMult !== null && declaredMult !== expanded.length) {
      report.warnings.push(`Site "${label}": declared multiplicity ${declaredMult} differs from expanded count ${expanded.length}.`)
    }
    const siteIndex = sites.length
    const siteReported: ReportedSiteQuantities = {
      fract: [
        parseCifQuantity(row[iX]),
        parseCifQuantity(row[iY]),
        parseCifQuantity(row[iZ]),
      ],
      occupancy: parseCifQuantity(iOcc >= 0 ? row[iOcc] : null),
      uiso: parseCifQuantity(iUiso >= 0 ? row[iUiso] : null),
      uij: anisoReportedByLabel.get(label) ?? null,
    }
    sites.push({
      label,
      element,
      fract,
      occupancy,
      multiplicity: expanded.length,
      wyckoff,
      uij: anisoByLabel.get(label) ?? null,
      reported: siteReported,
    })
    for (const p of expanded) {
      atoms.push({ id: nextId++, element, label, fract: p, siteIndex, occupancy })
    }
  }
  if (atoms.length === 0) return fail('Symmetry expansion produced no atoms.')

  // Cross-site dedup: a full-cell CIF may list atoms that symmetry expansion
  // reproduces from other sites. Merge atoms of the SAME element at the same
  // position (PARSER_TOLERANCES.frac_dedup_tol), keeping the first occurrence and
  // its occupancy. Different elements at one position (disorder) are deliberately
  // NOT merged.
  const deduped: UnitCellAtom[] = []
  for (const atom of atoms) {
    const dup = deduped.some(
      (d) => d.element === atom.element && fracClose(d.fract, atom.fract, TOL.frac_dedup_tol),
    )
    if (!dup) deduped.push(atom)
  }
  const removed = atoms.length - deduped.length
  if (removed > 0) {
    report.info.push(`Merged ${removed} duplicate atom position(s) reproduced across symmetry-equivalent sites.`)
  }
  deduped.forEach((atom, i) => {
    atom.id = i
  })
  atoms.length = 0
  atoms.push(...deduped)

  if (atoms.length > TOL.large_cell_atom_warn) {
    report.warnings.push(`Large unit cell (${atoms.length} atoms); rendering may be slow.`)
  }
  report.info.push(`Asymmetric unit: ${sites.length} site(s) → ${atoms.length} atoms in the unit cell.`)

  const z = parseCifNumber(findValue(block, '_cell_formula_units_Z'))
  const cifVolume = parseCifNumber(findValue(block, '_cell_volume'))
  const densityDiffraction = parseCifNumber(findValue(block, '_exptl_crystal_density_diffrn'))
  const densityMeasured = parseCifNumber(findValue(block, '_exptl_crystal_density_meas'))
  const pressure = parseCifNumber(findValue(block, '_diffrn_ambient_pressure'))
  const temperature = parseCifNumber(findValue(block, '_diffrn_ambient_temperature'))
  const conditionsParts: string[] = []
  if (pressure !== null) conditionsParts.push(`P = ${pressure} kPa`)
  if (temperature !== null) conditionsParts.push(`T = ${temperature} K`)
  const conditions = conditionsParts.length ? conditionsParts.join(', ') : null

  const authors = (() => {
    const loop = findLoop(block, ['_publ_author_name'])
    if (loop) {
      const idx = loop.tags.indexOf('_publ_author_name')
      return loop.rows.map((r) => r[idx]).join(', ')
    }
    return findValue(block, '_publ_author_name')
  })()
  const title = findValue(block, '_publ_section_title')
  const journal = findValue(block, '_journal_name_full', '_journal_coden_ASTM')
  const year = findValue(block, '_journal_year')
  const journalVolume = findValue(block, '_journal_volume')
  const pages = (() => {
    const f = findValue(block, '_journal_page_first')
    const l = findValue(block, '_journal_page_last')
    return f ? (l ? `${f}–${l}` : f) : null
  })()
  const codCode = findValue(block, '_cod_database_code', '_database_code_amcsd')
  const citationParts = [
    authors,
    year ? `(${year})` : null,
    title ? `${title.replace(/\s+/g, ' ').trim()}.` : null,
    journal ? `${journal}` : null,
    journalVolume ? `${journalVolume}` : null,
    pages,
  ].filter(Boolean)
  const citation = citationParts.length > 0 ? citationParts.join(' ') : sourceLabel

  const mineralName = findValue(block, '_chemical_name_mineral')
  const formulaSum = findValue(block, '_chemical_formula_sum')

  const volume = cifVolume ?? cellVolume(lattice)
  if (cifVolume !== null) {
    const computed = cellVolume(lattice)
    if (Math.abs(computed - cifVolume) / computed > TOL.cell_volume_rel_warn) {
      report.warnings.push(`Reported cell volume (${cifVolume} Å³) differs from the value computed from cell parameters (${computed.toFixed(3)} Å³).`)
    }
  }

  const consistency = validateConsistency({
    lattice,
    volume,
    z,
    formulaSum,
    atoms,
    sites,
    ops,
    resolved,
    hmRaw,
    densityDiffraction,
    densityMeasured,
  })
  report.errors.push(...consistency.errors)
  report.warnings.push(...consistency.warnings)
  report.info.push(...consistency.info)
  if (report.errors.length > 0) {
    return {
      report,
      structure: null,
      meta: { mineralName, formulaSum, citation, databaseCode: codCode },
    }
  }

  const classification = classifyProvenance(block.items)
  const codId = findValue(block, '_cod_database_code')
  const license = extractLicense(text)

  const reported = {
    cell: {
      a: parseCifQuantity(findValue(block, '_cell_length_a')),
      b: parseCifQuantity(findValue(block, '_cell_length_b')),
      c: parseCifQuantity(findValue(block, '_cell_length_c')),
      alpha: parseCifQuantity(findValue(block, '_cell_angle_alpha')),
      beta: parseCifQuantity(findValue(block, '_cell_angle_beta')),
      gamma: parseCifQuantity(findValue(block, '_cell_angle_gamma')),
      volume: parseCifQuantity(findValue(block, '_cell_volume')),
      codOriginalVolume: parseCifQuantity(findValue(block, '_cod_original_cell_volume')),
    },
    bonds: reportedGeometryRows(
      block,
      ['_geom_bond_atom_site_label_1', '_geom_bond_atom_site_label_2'],
      '_geom_bond_distance',
      ['_geom_bond_site_symmetry_1', '_geom_bond_site_symmetry_2'],
    ),
    angles: reportedGeometryRows(
      block,
      ['_geom_angle_atom_site_label_1', '_geom_angle_atom_site_label_2', '_geom_angle_atom_site_label_3'],
      '_geom_angle',
      ['_geom_angle_site_symmetry_1', '_geom_angle_site_symmetry_2', '_geom_angle_site_symmetry_3'],
    ),
  }

  const structure: StructureData = {
    lattice,
    volume,
    z,
    spaceGroupName,
    spaceGroupNumber: itNumber,
    crystalSystem,
    symmetryOperations: symopExprs,
    sites,
    atoms,
    reported,
    densityDiffraction,
    densityMeasured,
    conditions,
    provenance: {
      kind: classification.kind,
      source: codCode ? `CIF · COD ${codCode}` : `CIF · ${sourceLabel}`,
      sourceId: codCode ?? undefined,
      sourceUrl: codId ? codSourceUrl(codId) : undefined,
      detail: [citation, classification.evidence].filter(Boolean).join(' — '),
      license,
      accessed: new Date().toISOString().slice(0, 10),
    },
    rawCif: text,
    validation: report,
  }

  return {
    report,
    structure,
    meta: { mineralName, formulaSum, citation, databaseCode: codCode },
  }
}

export function cellVolume(l: Lattice): number {
  const { a, b, c, alpha, beta, gamma } = l
  const ca = Math.cos((alpha * Math.PI) / 180)
  const cb = Math.cos((beta * Math.PI) / 180)
  const cg = Math.cos((gamma * Math.PI) / 180)
  return a * b * c * Math.sqrt(1 - ca * ca - cb * cb - cg * cg + 2 * ca * cb * cg)
}