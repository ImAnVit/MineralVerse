import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseCif, parseCifNumber, parseCifQuantity } from './cif'
import { meanQuantity, stdDevQuantity } from './quantity'
import type { Quantity, QuantityKind } from '../types/mineral'

const fixtureDir = join(__dirname, '__fixtures__/cif')

const fixtureFiles = (): string[] => {
  const out: string[] = []
  const walk = (d: string): void => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const f = join(d, e.name)
      if (e.isDirectory()) walk(f)
      else if (e.name.endsWith('.cif')) out.push(f)
    }
  }
  walk(fixtureDir)
  return out.sort()
}

const loadFixture = (name: string): string => readFileSync(join(fixtureDir, name), 'utf8')

const tagValue = (cif: string, tag: string): string => {
  const m = new RegExp(`^${tag}\\s+(\\S+)`, 'm').exec(cif)
  if (!m) throw new Error(`tag ${tag} not found`)
  return m[1]
}

const numericTokens = (): string[] => {
  const tokens = new Set<string>()
  for (const f of fixtureFiles()) {
    for (const line of readFileSync(f, 'utf8').split(/\r?\n/)) {
      if (line.startsWith('#')) continue
      for (const t of line.split(/\s+/)) {
        if (t && /^[+-]?(?:\d|\.\d)/.test(t) && /^[0-9.eE+()-]+$/.test(t)) tokens.add(t)
      }
    }
  }
  return [...tokens].sort()
}

const present = (value: number, kind: QuantityKind = 'ratio', unit: string | null = null): Quantity => ({
  status: 'present',
  value,
  unit,
  su: null,
  suKind: 'unspecified',
  kind,
  literal: String(value),
})

describe('parseCifQuantity — parenthetical su from the real corpus', () => {
  // Hand-derived: su = (parenthetical digits) x 10^(exponent - decimal places).
  const cases: [string, number, number | null, string][] = [
    ['9.21(1)', 9.21, 0.01, 'beryl-1010541 _cell_length_a'],
    ['9.17(1)', 9.17, 0.01, 'beryl-1010541 _cell_length_c'],
    ['6.28689(13)', 6.28689, 0.00013, 'gypsum-2300258 _cell_length_a'],
    ['15.2131(4)', 15.2131, 0.0004, 'gypsum-2300258 _cell_length_b'],
    ['6.52996(14)', 6.52996, 0.00014, 'gypsum-2300258 _cell_length_c'],
    ['127.4304(8)', 127.4304, 0.0008, 'gypsum-2300258 _cell_angle_beta'],
    ['495.95(2)', 495.95, 0.02, 'gypsum-2300258 _cell_volume'],
    ['495.948(19)', 495.948, 0.019, 'gypsum-2300258 derived volume'],
    ['5.670(2)', 5.67, 0.002, 'gypsum-I-5000039 _cell_length_a'],
    ['15.201(2)', 15.201, 0.002, 'gypsum-I-5000039 _cell_length_b'],
    ['6.533(2)', 6.533, 0.002, 'gypsum-I-5000039 _cell_length_c'],
    ['118.60(7)', 118.6, 0.07, 'gypsum-I-5000039 _cell_angle_beta'],
    ['179.3442(28)', 179.3442, 0.0028, 'anorthoclase bond angle'],
    ['0.46970', 0.4697, null, 'quartz Si x — no su'],
    ['0.0000(32)', 0, 0.0032, 'anorthoclase Uij — value zero, su non-zero'],
    ['-0.0099(30)', -0.0099, 0.003, 'negative Uij — su stays positive'],
    ['0.0002(10)', 0.0002, 0.001, 'multi-digit su larger than the last place'],
    ['90(2)', 90, 2, 'integer mantissa — zero decimal places'],
    ['.5(1)', 0.5, 0.1, 'leading-dot mantissa'],
    ['5.(2)', 5, 2, 'trailing-dot mantissa'],
  ]
  for (const [literal, value, su, origin] of cases) {
    it(`${literal} → value ${value}, su ${su} (${origin})`, () => {
      const q = parseCifQuantity(literal)
      expect(q.status).toBe('present')
      expect(q.value).toBe(value)
      expect(q.su).toBe(su)
      expect(q.suKind).toBe(su === null ? 'unspecified' : 'cif_parenthetical')
      expect(q.literal).toBe(literal)
      expect(q.unit).toBeNull()
      expect(q.kind).toBe('ratio')
    })
  }
})

describe('parseCifQuantity — absent uncertainty is null, never zero', () => {
  for (const literal of ['4.916', '5.4054', '90', '2.646', '113.131', '0', '0.00000']) {
    it(`${literal} carries su null and suKind 'unspecified'`, () => {
      const q = parseCifQuantity(literal)
      expect(q.status).toBe('present')
      expect(q.su).toBeNull()
      expect(q.su).not.toBe(0)
      expect(q.suKind).toBe('unspecified')
    })
  }

  it('a zero value is not a missing value', () => {
    const q = parseCifQuantity('0')
    expect(q.status).toBe('present')
    expect(q.value).toBe(0)
  })

  it('an explicitly stated (0) is recorded as a stated zero, not as unspecified', () => {
    const q = parseCifQuantity('9.21(0)')
    expect(q.su).toBe(0)
    expect(q.suKind).toBe('cif_parenthetical')
  })
})

describe('parseCifQuantity — exponent notation scales value and su together', () => {
  const cases: [string, number, number | null][] = [
    ['1.234(5)e2', 123.4, 0.5],
    ['1.234e2(5)', 123.4, 0.5],
    ['1.234(5)E-2', 0.01234, 0.00005],
    ['1.234e-2(5)', 0.01234, 0.00005],
    ['-1.5(2)e3', -1500, 200],
    ['5(2)e-3', 0.005, 0.002],
    ['9.21(1)e0', 9.21, 0.01],
    ['1.234e2', 123.4, null],
    ['1E3', 1000, null],
  ]
  for (const [literal, value, su] of cases) {
    it(`${literal} → value ${value}, su ${su}`, () => {
      const q = parseCifQuantity(literal)
      expect(q.status).toBe('present')
      expect(q.value).toBe(value)
      expect(q.su).toBe(su)
      expect(q.suKind).toBe(su === null ? 'unspecified' : 'cif_parenthetical')
      expect(q.literal).toBe(literal)
    })
  }
})

describe('parseCifQuantity — missing markers', () => {
  for (const literal of ['?', '.', '', '   ']) {
    it(`${JSON.stringify(literal)} → status 'missing', value null`, () => {
      const q = parseCifQuantity(literal)
      expect(q.status).toBe('missing')
      expect(q.value).toBeNull()
      expect(q.su).toBeNull()
      expect(q.suKind).toBeNull()
      expect(q.literal).toBe(literal)
    })
  }

  it('null input → missing with a null literal', () => {
    const q = parseCifQuantity(null)
    expect(q.status).toBe('missing')
    expect(q.value).toBeNull()
    expect(q.literal).toBeNull()
  })
})

describe('parseCifQuantity — invalid input is unknown, not missing', () => {
  const invalid = [
    'abc',
    '2.4.1',
    '9.21(1',
    '9.21()',
    '9.21(x)',
    '9.21(1)(2)',
    '1.2(3)e4(5)',
    '--5',
    'NaN',
    'Infinity',
    '1e999',
    '1.2(3)e999',
    '2010-06-29',
  ]
  for (const literal of invalid) {
    it(`${JSON.stringify(literal)} → status 'unknown', value null, literal kept`, () => {
      const q = parseCifQuantity(literal)
      expect(q.status).toBe('unknown')
      expect(q.value).toBeNull()
      expect(q.su).toBeNull()
      expect(q.suKind).toBeNull()
      expect(q.literal).toBe(literal)
    })
  }
})

describe('parseCifQuantity — the original literal is preserved exactly', () => {
  const cases: [string, number][] = [
    ['5.670(2)', 5.67],
    ['0.46970', 0.4697],
    ['9.210(10)', 9.21],
    ['+4.916', 4.916],
    ['0000789', 789],
    ['1E3', 1000],
    ['1.00000', 1],
    [' 9.21(1) ', 9.21],
  ]
  for (const [literal, value] of cases) {
    it(`${JSON.stringify(literal)} keeps its spelling while parsing to ${value}`, () => {
      const q = parseCifQuantity(literal)
      expect(q.literal).toBe(literal)
      expect(q.literal).not.toBe(String(value))
      expect(q.value).toBe(value)
    })
  }

  it('surrounding whitespace is parsed but not stripped from the record', () => {
    const q = parseCifQuantity(' 9.21(1) ')
    expect(q.su).toBe(0.01)
    expect(q.literal).toBe(' 9.21(1) ')
  })
})

describe('parseCifQuantity — su survives extraction from the fixture files', () => {
  const cases: [string, string, string, number, number | null][] = [
    ['beryl-1010541.cif', '_cell_length_a', '9.21(1)', 9.21, 0.01],
    ['gypsum-2300258.cif', '_cell_length_a', '6.28689(13)', 6.28689, 0.00013],
    ['gypsum-I-5000039.cif', '_cell_length_a', '5.670(2)', 5.67, 0.002],
    ['quartz-9000775.cif', '_cell_length_a', '4.916', 4.916, null],
  ]
  for (const [file, tag, literal, value, su] of cases) {
    it(`${file} ${tag} is ${literal} and retains su ${su}`, () => {
      const raw = tagValue(loadFixture(file), tag)
      expect(raw).toBe(literal)
      const q = parseCifQuantity(raw)
      expect(q.value).toBe(value)
      expect(q.su).toBe(su)
      expect(q.literal).toBe(literal)
    })
  }
})

describe('P0 behaviour is untouched — no Quantity wired into StructureData', () => {
  it('beryl lattice is still plain numbers with exactly the six P0 fields', () => {
    const s = parseCif(loadFixture('beryl-1010541.cif'), 'beryl').structure!
    expect(s.lattice.a).toBe(9.21)
    expect(s.lattice.c).toBe(9.17)
    expect(Object.keys(s.lattice).sort()).toEqual(['a', 'alpha', 'b', 'beta', 'c', 'gamma'])
  })

  it('gypsum lattice still drops su exactly as P0 did', () => {
    const s = parseCif(loadFixture('gypsum-2300258.cif'), 'gypsum').structure!
    expect(s.lattice.a).toBe(6.28689)
    expect(s.lattice.beta).toBe(127.4304)
    expect(s.volume).toBe(495.95)
  })

  it('quartz StructureData keys are the P0 set plus the additive reported block', () => {
    const s = parseCif(loadFixture('quartz-9000775.cif'), 'quartz').structure!
    expect(Object.keys(s).sort()).toEqual([
      'atoms',
      'conditions',
      'crystalSystem',
      'densityDiffraction',
      'densityMeasured',
      'lattice',
      'provenance',
      'rawCif',
      'reported',
      'sites',
      'spaceGroupName',
      'spaceGroupNumber',
      'symmetryOperations',
      'validation',
      'volume',
      'z',
    ])
  })
})

describe('statistics are gated by measurement scale', () => {
  const mohs = (v: number): Quantity => present(v, 'ordinal')

  it('meanQuantity rejects ordinal Mohs hardness', () => {
    expect(() => meanQuantity([mohs(7), mohs(6), mohs(7)])).toThrow(/ordinal/)
  })

  it('stdDevQuantity rejects ordinal Mohs hardness', () => {
    expect(() => stdDevQuantity([mohs(7), mohs(6), mohs(7)])).toThrow(/ordinal/)
  })

  it('meanQuantity rejects a single ordinal hidden among ratio values', () => {
    expect(() => meanQuantity([present(1.544), mohs(7)])).toThrow(/ordinal/)
  })

  for (const kind of ['categorical', 'text'] as QuantityKind[]) {
    it(`meanQuantity rejects ${kind} quantities`, () => {
      expect(() => meanQuantity([present(1, kind), present(2, kind)])).toThrow(new RegExp(kind))
    })
    it(`stdDevQuantity rejects ${kind} quantities`, () => {
      expect(() => stdDevQuantity([present(1, kind), present(2, kind)])).toThrow(new RegExp(kind))
    })
  }

  it('meanQuantity accepts ratio quantities', () => {
    const q = meanQuantity([present(2, 'ratio', 'dimensionless'), present(4, 'ratio', 'dimensionless')])
    expect(q.status).toBe('present')
    expect(q.value).toBe(3)
    expect(q.kind).toBe('ratio')
    expect(q.unit).toBe('dimensionless')
    expect(q.literal).toBeNull()
  })

  it('meanQuantity accepts interval quantities such as degrees Celsius', () => {
    const q = meanQuantity([present(20, 'interval', '°C'), present(30, 'interval', '°C')])
    expect(q.value).toBe(25)
    expect(q.kind).toBe('interval')
    expect(q.unit).toBe('°C')
  })

  it('stdDevQuantity computes the sample standard deviation (n-1)', () => {
    const q = stdDevQuantity([present(1), present(2), present(3)])
    expect(q.value).toBe(1)
  })

  it('stdDevQuantity rejects a single value — n-1 would be zero', () => {
    expect(() => stdDevQuantity([present(1)])).toThrow()
  })

  it('meanQuantity rejects an empty list', () => {
    expect(() => meanQuantity([])).toThrow()
  })

  it('meanQuantity rejects missing values instead of treating them as zero', () => {
    const missing: Quantity = {
      status: 'missing',
      value: null,
      unit: null,
      su: null,
      suKind: null,
      kind: 'ratio',
      literal: '?',
    }
    expect(() => meanQuantity([present(2), missing])).toThrow(/missing/)
  })

  it('meanQuantity rejects mixed measurement scales', () => {
    expect(() => meanQuantity([present(2, 'ratio'), present(3, 'interval')])).toThrow(/scale/)
  })

  it('meanQuantity rejects mixed units', () => {
    expect(() => meanQuantity([present(2, 'ratio', 'Å'), present(3, 'ratio', 'nm')])).toThrow(/unit/)
  })

  it('uncertainties are not propagated or invented by the statistics helpers', () => {
    const a: Quantity = { ...present(1.544), su: 0.001, suKind: 'cif_parenthetical' }
    const b: Quantity = { ...present(1.553), su: 0.002, suKind: 'reported_sd' }
    const m = meanQuantity([a, b])
    expect(m.value).toBeCloseTo(1.5485, 12)
    expect(m.su).toBeNull()
    expect(m.suKind).toBeNull()
    expect(stdDevQuantity([a, b]).su).toBeNull()
  })
})

// Frozen characterization baseline: every distinct numeric token in the CIF
// regression corpus paired with the value parseCifNumber returned before P1.2.
// Captured from the unmodified parser; expectations are literals, not recomputed.
const BASELINE: [string, number | null][] = [
  ['-0.00001', -0.00001],
  ['-0.00002', -0.00002],
  ['-0.00011', -0.00011],
  ['-0.00042', -0.00042],
  ['-0.00085', -0.00085],
  ['-0.00099', -0.00099],
  ['-0.00150', -0.0015],
  ['-0.00291', -0.00291],
  ['-0.00296', -0.00296],
  ['-0.00394', -0.00394],
  ['-0.00408', -0.00408],
  ['-0.00411', -0.00411],
  ['-0.00592', -0.00592],
  ['-0.00821', -0.00821],
  ['-0.0099(30)', -0.0099],
  ['-1', -1],
  ['-101', -101],
  ['-102', -102],
  ['-2', -2],
  ['-2.000', -2],
  ['-3', -3],
  ['.001', 0.001],
  ['0', 0],
  ['0.', 0],
  ['0.0', 0],
  ['0.0000(32)', 0],
  ['0.00000', 0],
  ['0.0002(10)', 0.0002],
  ['0.0008(22)', 0.0008],
  ['0.0017(20)', 0.0017],
  ['0.0018(12)', 0.0018],
  ['0.00204', 0.00204],
  ['0.0024(22)', 0.0024],
  ['0.0031(31)', 0.0031],
  ['0.00358', 0.00358],
  ['0.0037(30)', 0.0037],
  ['0.0038(11)', 0.0038],
  ['0.00435', 0.00435],
  ['0.00465', 0.00465],
  ['0.00532', 0.00532],
  ['0.00557', 0.00557],
  ['0.0056(10)', 0.0056],
  ['0.00567', 0.00567],
  ['0.00577', 0.00577],
  ['0.0060(10)', 0.006],
  ['0.0064(10)', 0.0064],
  ['0.00646', 0.00646],
  ['0.0066(14)', 0.0066],
  ['0.00676', 0.00676],
  ['0.00695', 0.00695],
  ['0.0071(12)', 0.0071],
  ['0.00716', 0.00716],
  ['0.00722', 0.00722],
  ['0.00725', 0.00725],
  ['0.00739', 0.00739],
  ['0.0075(9)', 0.0075],
  ['0.00760', 0.0076],
  ['0.0079(9)', 0.0079],
  ['0.00823', 0.00823],
  ['0.00854', 0.00854],
  ['0.0086(19)', 0.0086],
  ['0.00861', 0.00861],
  ['0.00906', 0.00906],
  ['0.00910', 0.0091],
  ['0.0092', 0.0092],
  ['0.0092(34)', 0.0092],
  ['0.0097(9)', 0.0097],
  ['0.00973', 0.00973],
  ['0.01039', 0.01039],
  ['0.0104(20)', 0.0104],
  ['0.0108(18)', 0.0108],
  ['0.011', 0.011],
  ['0.01134', 0.01134],
  ['0.01153', 0.01153],
  ['0.01180', 0.0118],
  ['0.01210', 0.0121],
  ['0.01229', 0.01229],
  ['0.01253', 0.01253],
  ['0.0127(32)', 0.0127],
  ['0.0128(15)', 0.0128],
  ['0.0132(22)', 0.0132],
  ['0.01322', 0.01322],
  ['0.0133(11)', 0.0133],
  ['0.01342', 0.01342],
  ['0.0136(20)', 0.0136],
  ['0.0142', 0.0142],
  ['0.01494', 0.01494],
  ['0.01495', 0.01495],
  ['0.0161(13)', 0.0161],
  ['0.01745', 0.01745],
  ['0.01831', 0.01831],
  ['0.01849', 0.01849],
  ['0.01855', 0.01855],
  ['0.0186(26)', 0.0186],
  ['0.02002', 0.02002],
  ['0.02051', 0.02051],
  ['0.02124', 0.02124],
  ['0.02134', 0.02134],
  ['0.0214(13)', 0.0214],
  ['0.0216(5)', 0.0216],
  ['0.02173', 0.02173],
  ['0.0221(13)', 0.0221],
  ['0.02219', 0.02219],
  ['0.0222(14)', 0.0222],
  ['0.02231', 0.02231],
  ['0.02279(15)', 0.02279],
  ['0.02343', 0.02343],
  ['0.02345', 0.02345],
  ['0.02420', 0.0242],
  ['0.0250(18)', 0.025],
  ['0.02595', 0.02595],
  ['0.02646', 0.02646],
  ['0.02705', 0.02705],
  ['0.02731', 0.02731],
  ['0.02750', 0.0275],
  ['0.03158', 0.03158],
  ['0.0324(24)', 0.0324],
  ['0.03320', 0.0332],
  ['0.03477', 0.03477],
  ['0.0353(4)', 0.0353],
  ['0.03758', 0.03758],
  ['0.0381(28)', 0.0381],
  ['0.0381(33)', 0.0381],
  ['0.03841', 0.03841],
  ['0.03843', 0.03843],
  ['0.03881', 0.03881],
  ['0.0396(27)', 0.0396],
  ['0.0396(33)', 0.0396],
  ['0.04061', 0.04061],
  ['0.04182', 0.04182],
  ['0.04185', 0.04185],
  ['0.04375', 0.04375],
  ['0.05181', 0.05181],
  ['0.05324', 0.05324],
  ['0.05409', 0.05409],
  ['0.05463', 0.05463],
  ['0.05861', 0.05861],
  ['0.06070', 0.0607],
  ['0.06833', 0.06833],
  ['0.06991', 0.06991],
  ['0.0763(5)', 0.0763],
  ['0.0774(4)', 0.0774],
  ['0.0784(7)', 0.0784],
  ['0.07854(27)', 0.07854],
  ['0.0787(6)', 0.0787],
  ['0.0872(9)', 0.0872],
  ['0.09133', 0.09133],
  ['0.1', 0.1],
  ['0.11590', 0.1159],
  ['0.11670', 0.1167],
  ['0.11910', 0.1191],
  ['0.12', 0.12],
  ['0.12480', 0.1248],
  ['0.1314(5)', 0.1314],
  ['0.13257(14)', 0.13257],
  ['0.13660', 0.1366],
  ['0.13730', 0.1373],
  ['0.14080', 0.1408],
  ['0.14530', 0.1453],
  ['0.14560', 0.1456],
  ['0.15', 0.15],
  ['0.16020(26)', 0.1602],
  ['0.17970', 0.1797],
  ['0.1824(6)', 0.1824],
  ['0.18253(18)', 0.18253],
  ['0.18830', 0.1883],
  ['0.19490', 0.1949],
  ['0.2', 0.2],
  ['0.22360', 0.2236],
  ['0.22380', 0.2238],
  ['0.23690', 0.2369],
  ['0.24', 0.24],
  ['0.24203(34)', 0.24203],
  ['0.2426(4)', 0.2426],
  ['0.25', 0.25],
  ['0.25000', 0.25],
  ['0.25440', 0.2544],
  ['0.25670', 0.2567],
  ['0.2578(8)', 0.2578],
  ['0.26690', 0.2669],
  ['0.27960', 0.2796],
  ['0.28840', 0.2884],
  ['0.3', 0.3],
  ['0.30510', 0.3051],
  ['0.30780', 0.3078],
  ['0.31030', 0.3103],
  ['0.33300', 0.333],
  ['0.3333', 0.3333],
  ['0.33333', 0.33333],
  ['0.34310', 0.3431],
  ['0.3784(12)', 0.3784],
  ['0.38760', 0.3876],
  ['0.39', 0.39],
  ['0.40870', 0.4087],
  ['0.41350', 0.4135],
  ['0.4597(11)', 0.4597],
  ['0.46970', 0.4697],
  ['0.48', 0.48],
  ['0.49850', 0.4985],
  ['0.5', 0.5],
  ['0.50000', 0.5],
  ['0.5515(9)', 0.5515],
  ['0.5871(4)', 0.5871],
  ['0.5936(9)', 0.5936],
  ['0.61570', 0.6157],
  ['0.6191(5)', 0.6191],
  ['0.66667', 0.66667],
  ['0.6667', 0.6667],
  ['0.66700', 0.667],
  ['0.6674(8)', 0.6674],
  ['0.69490', 0.6949],
  ['0.69850', 0.6985],
  ['0.75', 0.75],
  ['0.75000', 0.75],
  ['0.7512(8)', 0.7512],
  ['0.7586(10)', 0.7586],
  ['0.80510', 0.8051],
  ['0.82420', 0.8242],
  ['0.9101(4)', 0.9101],
  ['0.929(7)', 0.929],
  ['0.9623(10)', 0.9623],
  ['0000641', 641],
  ['0000789', 789],
  ['0000875', 875],
  ['0000984', 984],
  ['0001040', 1040],
  ['0005164', 5164],
  ['1', 1],
  ['1.', 1],
  ['1.0', 1],
  ['1.00000', 1],
  ['1.007(6)', 1.007],
  ['1.473(4)', 1.473],
  ['1.474(4)', 1.474],
  ['1.559(7)', 1.559],
  ['1.823(5)', 1.823],
  ['1.943(6)', 1.943],
  ['10', 10],
  ['100', 100],
  ['1000131', 1000131],
  ['1000241', 1000241],
  ['1000242', 1000242],
  ['1000478', 1000478],
  ['1000479', 1000479],
  ['1000480', 1000480],
  ['1000481', 1000481],
  ['1000482', 1000482],
  ['1000483', 1000483],
  ['1000484', 1000484],
  ['1000608', 1000608],
  ['1000610', 1000610],
  ['1000611', 1000611],
  ['1000612', 1000612],
  ['1000614', 1000614],
  ['1000615', 1000615],
  ['1000619', 1000619],
  ['101', 101],
  ['1010541', 1010541],
  ['102', 102],
  ['103.49(11)', 103.49],
  ['106.74(11)', 106.74],
  ['107.2(5)', 107.2],
  ['11', 11],
  ['110.5(4)', 110.5],
  ['110.74(12)', 110.74],
  ['111', 111],
  ['111.14(10)', 111.14],
  ['111.4(4)', 111.4],
  ['113.131', 113.131],
  ['114.54(31)', 114.54],
  ['116.109', 116.109],
  ['1176', 1176],
  ['118.60(7)', 118.6],
  ['1188', 1188],
  ['12', 12],
  ['12.9800', 12.98],
  ['120', 120],
  ['123.89(9)', 123.89],
  ['125.86(19)', 125.86],
  ['127.40(19)', 127.4],
  ['127.4304(8)', 127.4304],
  ['13', 13],
  ['131.01(10)', 131.01],
  ['136', 136],
  ['137.8(4)', 137.8],
  ['14', 14],
  ['141.10(21)', 141.1],
  ['141.72(7)', 141.72],
  ['142.58(21)', 142.58],
  ['142802', 142802],
  ['149.18(14)', 149.18],
  ['15', 15],
  ['15.201(2)', 15.201],
  ['15.2131(4)', 15.2131],
  ['151.99(14)', 151.99],
  ['152.84(14)', 152.84],
  ['1527', 1527],
  ['154', 154],
  ['16', 16],
  ['16.0', 16],
  ['160.09(8)', 160.09],
  ['162.173', 162.173],
  ['167', 167],
  ['168347040', 168347040],
  ['17', 17],
  ['17.061', 17.061],
  ['1715', 1715],
  ['172.17', 172.17],
  ['179.3442(28)', 179.3442],
  ['192', 192],
  ['1926', 1926],
  ['1974', 1974],
  ['1978', 1978],
  ['1979', 1979],
  ['1980', 1980],
  ['1982', 1982],
  ['1985', 1985],
  ['1986', 1986],
  ['2', 2],
  ['2.000', 2],
  ['2.31', 2.31],
  ['2.3571(34)', 2.3571],
  ['2.380(4)', 2.38],
  ['2.394', 2.394],
  ['2.4.1', null],
  ['2.5468(22)', 2.5468],
  ['2.552', 2.552],
  ['2.5622(27)', 2.5622],
  ['2.646', 2.646],
  ['2.713', 2.713],
  ['2.944(5)', 2.944],
  ['2.959', 2.959],
  ['2009', 2009],
  ['2010-06-29', null],
  ['2010-12-29', null],
  ['2011-07-08', null],
  ['2017-08-16', null],
  ['225', 225],
  ['2300258', 2300258],
  ['24', 24],
  ['24.0', 24],
  ['25', 25],
  ['27.54(9)', 27.54],
  ['27.62(8)', 27.62],
  ['297.15', 297.15],
  ['3', 3],
  ['3.000', 3],
  ['3.131(6)', 3.131],
  ['3.14350(8)', 3.1435],
  ['30', 30],
  ['300', 300],
  ['32', 32],
  ['337', 337],
  ['34.72(29)', 34.72],
  ['342', 342],
  ['367.611', 367.611],
  ['38.09(33)', 38.09],
  ['4', 4],
  ['4.0', 4],
  ['4.000', 4],
  ['4.046(5)', 4.046],
  ['4.250', 4.25],
  ['4.593', 4.593],
  ['4.916', 4.916],
  ['4.988', 4.988],
  ['400', 400],
  ['42', 42],
  ['494.4', 494.4],
  ['495.948(19)', 495.948],
  ['495.95(2)', 495.95],
  ['5', 5],
  ['5.0', 5],
  ['5.000', 5],
  ['5.4054', 5.4054],
  ['5.4533', 5.4533],
  ['5.670(2)', 5.67],
  ['5000039', 5000039],
  ['53.06(9)', 53.06],
  ['53.68(11)', 53.68],
  ['55.15(7)', 55.15],
  ['590', 590],
  ['6', 6],
  ['6.000', 6],
  ['6.28689(13)', 6.28689],
  ['6.52996(14)', 6.52996],
  ['6.533(2)', 6.533],
  ['600', 600],
  ['62.422', 62.422],
  ['63', 63],
  ['65', 65],
  ['67', 67],
  ['673.15', 673.15],
  ['673.6', 673.6],
  ['674.656', 674.656],
  ['68.86(10)', 68.86],
  ['691', 691],
  ['696.510', 696.51],
  ['7', 7],
  ['7.1582', 7.1582],
  ['70', 70],
  ['71', 71],
  ['714', 714],
  ['75.89(10)', 75.89],
  ['76.96(10)', 76.96],
  ['77', 77],
  ['77.68(9)', 77.68],
  ['79.47(11)', 79.47],
  ['8', 8],
  ['8.3482', 8.3482],
  ['82.07(7)', 82.07],
  ['83.23(9)', 83.23],
  ['85', 85],
  ['85.70(9)', 85.7],
  ['85.95(8)', 85.95],
  ['9', 9],
  ['9.17(1)', 9.17],
  ['9.188', 9.188],
  ['9.208', 9.208],
  ['9.21(1)', 9.21],
  ['90', 90],
  ['90.0', 90],
  ['9000629', 9000629],
  ['9000775', 9000775],
  ['9000856', 9000856],
  ['9000965', 9000965],
  ['9001018', 9001018],
  ['9004141', 9004141],
  ['920', 920],
  ['921', 921],
  ['929', 929],
  ['930', 930],
  ['96.34(10)', 96.34],
  ['96.67(20)', 96.67],
  ['975', 975],
  ['977', 977],
  ['98.31(18)', 98.31],
  ['98.71(16)', 98.71],
  ['984', 984],
  ['99.40(15)', 99.4],
  ['996', 996],
]

// Additive extension (P1.9p): the 38 distinct numeric tokens introduced by the
// publisher-sourced pyrite derivative fixture. The 440 frozen entries above are
// untouched. These expectations follow the same pre-P1.2 rule — drop a trailing
// parenthetical esd, then read the remaining literal — and that rule was checked
// against all 440 frozen pairs (zero mismatches) before these literals were recorded.
const PYRITE_BASELINE: [string, number | null][] = [
  ['0.0079(3)', 0.0079],
  ['0.0097(3)', 0.0097],
  ['0.2536', 0.2536],
  ['0.2847', 0.2847],
  ['0.3072', 0.3072],
  ['0.38533', 0.38533],
  ['0.38533(11)', 0.38533],
  ['0.8669', 0.8669],
  ['0.945', 0.945],
  ['1.000', 1],
  ['1.0369', 1.0369],
  ['1.4379', 1.4379],
  ['1.4679', 1.4679],
  ['1.5863', 1.5863],
  ['11.7695', 11.7695],
  ['119.97', 119.97],
  ['15.3535', 15.3535],
  ['159.1963(26)', 159.1963],
  ['18', 18],
  ['19', 19],
  ['2.1528(7)', 2.1528],
  ['2.2658(5)', 2.2658],
  ['2.26580(16)', 2.2658],
  ['2.3045', 2.3045],
  ['20', 20],
  ['21', 21],
  ['22', 22],
  ['22.2151', 22.2151],
  ['23', 23],
  ['3.5222', 3.5222],
  ['4.7611', 4.7611],
  ['5.0054', 5.0054],
  ['5.2034', 5.2034],
  ['5.419730(29)', 5.41973],
  ['56.172', 56.172],
  ['6.9053', 6.9053],
  ['7.3573', 7.3573],
  ['76.8805', 76.8805],
]

// Forsterite extension (P1.11): the 70 numeric tokens introduced by the two
// forsterite corpus fixtures (COD 9000319 good + 1572966 defective regression),
// disjoint from the 478 pre-existing tokens. Each value is parseCifNumber's own
// output; the two null entries are a date and a version string, not numbers.
const FORSTERITE_BASELINE: [string, number | null][] = [
  ['0.0001', 0.0001],
  ['0.00101', 0.00101],
  ['0.00279', 0.00279],
  ['0.00304', 0.00304],
  ['0.00329', 0.00329],
  ['0.00342', 0.00342],
  ['0.0147(13)', 0.0147],
  ['0.0149', 0.0149],
  ['0.03310', 0.0331],
  ['0.0488(11)', 0.0488],
  ['0.0701(9)', 0.0701],
  ['0.0854(9)', 0.0854],
  ['0.09130', 0.0913],
  ['0.09400', 0.094],
  ['0.1215', 0.1215],
  ['0.1266', 0.1266],
  ['0.1570', 0.157],
  ['0.16280', 0.1628],
  ['0.22150', 0.2215],
  ['0.2222(11)', 0.2222],
  ['0.2461(15)', 0.2461],
  ['0.2768(4)', 0.2768],
  ['0.27740', 0.2774],
  ['0.27770', 0.2777],
  ['0.2809(15)', 0.2809],
  ['0.3459(6)', 0.3459],
  ['0.4010(4)', 0.401],
  ['0.4142', 0.4142],
  ['0.42620', 0.4262],
  ['0.4440(10)', 0.444],
  ['0.44740', 0.4474],
  ['0.76570', 0.7657],
  ['0.80(11)', 0.8],
  ['0.90(11)', 0.9],
  ['0.99150', 0.9915],
  ['0000328', 328],
  ['1.00(15)', 1],
  ['1.24', 1.24],
  ['1.4787(64)', 1.4787],
  ['1.540596', 1.540596],
  ['10.2048(13)', 10.2048],
  ['10.207', 10.207],
  ['103.449(322)', 103.449],
  ['140.691', 140.691],
  ['1572966', 1572966],
  ['1973', 1973],
  ['2020-07-09', null],
  ['2024', 2024],
  ['290.296', 290.296],
  ['290.31(6)', 290.31],
  ['295(2)', 295],
  ['298.15', 298.15],
  ['3.219', 3.219],
  ['3500031', 3500031],
  ['3500271', 3500271],
  ['4.6.8', null],
  ['4.7542(5)', 4.7542],
  ['4.756', 4.756],
  ['5.980', 5.98],
  ['5.9839(7)', 5.9839],
  ['58', 58],
  ['586', 586],
  ['588', 588],
  ['593', 593],
  ['62', 62],
  ['8170', 8170],
  ['85.006', 85.006],
  ['90.000', 90],
  ['900', 900],
  ['9000319', 9000319],
]

// Grossular extension (P1.14): the 27 numeric tokens introduced by the
// grossular-9000439 corpus fixture, disjoint from the 548 pre-existing tokens.
// Each value is parseCifNumber's own output.
const GROSSULAR_BASELINE: [string, number | null][] = [
  ['-0.00249', -0.00249],
  ['-0.00320', -0.0032],
  ['0.00043', 0.00043],
  ['0.00064', 0.00064],
  ['0.00100', 0.001],
  ['0.00227', 0.00227],
  ['0.00483', 0.00483],
  ['0.00507', 0.00507],
  ['0.00519', 0.00519],
  ['0.00547', 0.00547],
  ['0.00633', 0.00633],
  ['0.00960', 0.0096],
  ['0.03800', 0.038],
  ['0.04470', 0.0447],
  ['0.12500', 0.125],
  ['0.37500', 0.375],
  ['0.65120', 0.6512],
  ['0000450', 450],
  ['11.846', 11.846],
  ['1662.322', 1662.322],
  ['1975', 1975],
  ['218', 218],
  ['228', 228],
  ['230', 230],
  ['3.600', 3.6],
  ['60', 60],
  ['9000439', 9000439],
]

const CORPUS_TOKENS = [...BASELINE, ...PYRITE_BASELINE, ...FORSTERITE_BASELINE, ...GROSSULAR_BASELINE].map(([literal]) => literal).sort()

describe('parseCifNumber characterization — frozen pre-P1.2 baseline', () => {
  it('returns exactly the recorded value for all 440 frozen tokens', () => {
    expect(BASELINE.length).toBe(440)
    for (const [literal, expected] of BASELINE) {
      expect(parseCifNumber(literal), literal).toBe(expected)
    }
  })

  it('still rejects null and the CIF missing markers', () => {
    expect(parseCifNumber(null)).toBeNull()
    expect(parseCifNumber('?')).toBeNull()
    expect(parseCifNumber('.')).toBeNull()
    expect(parseCifNumber('')).toBeNull()
    expect(parseCifNumber('   ')).toBeNull()
  })

  it('the baseline still covers every numeric token in the corpus', () => {
    expect(numericTokens()).toEqual(CORPUS_TOKENS)
  })

  it('parseCifQuantity agrees with the frozen baseline on every corpus token', () => {
    for (const [literal, expected] of BASELINE) {
      const q = parseCifQuantity(literal)
      expect(q.value, literal).toBe(expected)
      expect(q.literal, literal).toBe(literal)
    }
  })

  it('all 135 parenthetical corpus tokens recover their stated esd digits', () => {
    let checked = 0
    for (const [literal, expected] of BASELINE) {
      const m = /^([+-]?(?:\d+\.?\d*|\.\d+))\((\d+)\)$/.exec(literal)
      if (!m) continue
      checked++
      const q = parseCifQuantity(literal)
      const decimals = m[1].includes('.') ? m[1].split('.')[1].length : 0
      expect(q.value, literal).toBe(expected)
      expect(q.suKind, literal).toBe('cif_parenthetical')
      expect(Math.round(q.su! * 10 ** decimals), literal).toBe(Number(m[2]))
    }
    expect(checked).toBe(135)
  })

  it('returns exactly the recorded value for all 38 pyrite-fixture tokens', () => {
    expect(PYRITE_BASELINE.length).toBe(38)
    for (const [literal, expected] of PYRITE_BASELINE) {
      expect(parseCifNumber(literal), literal).toBe(expected)
    }
  })

  it('parseCifQuantity agrees with the pyrite extension on every token', () => {
    for (const [literal, expected] of PYRITE_BASELINE) {
      const q = parseCifQuantity(literal)
      expect(q.value, literal).toBe(expected)
      expect(q.literal, literal).toBe(literal)
    }
  })

  it('all 8 parenthetical pyrite tokens recover their stated esd digits', () => {
    let checked = 0
    for (const [literal, expected] of PYRITE_BASELINE) {
      const m = /^([+-]?(?:\d+\.?\d*|\.\d+))\((\d+)\)$/.exec(literal)
      if (!m) continue
      checked++
      const q = parseCifQuantity(literal)
      const decimals = m[1].includes('.') ? m[1].split('.')[1].length : 0
      expect(q.value, literal).toBe(expected)
      expect(q.suKind, literal).toBe('cif_parenthetical')
      expect(Math.round(q.su! * 10 ** decimals), literal).toBe(Number(m[2]))
    }
    expect(checked).toBe(8)
  })

  it('returns exactly the recorded value for all 70 forsterite-fixture tokens', () => {
    expect(FORSTERITE_BASELINE.length).toBe(70)
    for (const [literal, expected] of FORSTERITE_BASELINE) {
      expect(parseCifNumber(literal), literal).toBe(expected)
    }
  })

  it('parseCifQuantity agrees with the forsterite extension on every token', () => {
    for (const [literal, expected] of FORSTERITE_BASELINE) {
      const q = parseCifQuantity(literal)
      expect(q.value, literal).toBe(expected)
      expect(q.literal, literal).toBe(literal)
    }
  })

  it('all 21 parenthetical forsterite tokens recover their stated esd digits', () => {
    let checked = 0
    for (const [literal, expected] of FORSTERITE_BASELINE) {
      const m = /^([+-]?(?:\d+\.?\d*|\.\d+))\((\d+)\)$/.exec(literal)
      if (!m) continue
      checked++
      const q = parseCifQuantity(literal)
      const decimals = m[1].includes('.') ? m[1].split('.')[1].length : 0
      expect(q.value, literal).toBe(expected)
      expect(q.suKind, literal).toBe('cif_parenthetical')
      expect(Math.round(q.su! * 10 ** decimals), literal).toBe(Number(m[2]))
    }
    expect(checked).toBe(21)
  })
})