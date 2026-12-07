import { afterEach, describe, expect, it } from 'vitest'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createArtifactStore, type ArtifactStore } from './artifacts'

const CIF_DIR = join(__dirname, '../lib/__fixtures__/cif')

// SHA-256 values recorded at retrieval time in SOURCES.md. The store must
// reproduce them exactly from the preserved bytes, not from a re-encoding.
const CORPUS: [string, string][] = [
  ['quartz-9000775.cif', '573e4a570f2cf9e5c338cfb4f23c94fe6c6254de5ee90d9851204d912aa5ea48'],
  ['rutile-9004141.cif', 'ce9abab142351e802bde3eb40dbb554bb3ccec08e8c6ddc4299c0c532e9794ce'],
  ['beryl-1010541.cif', 'ebd3aa572e97fe702db2dfc140a8661f36f7f7b863c37bb142922289c4a3a0c4'],
  ['gypsum-2300258.cif', '7974b03dd8eecddb694edab459a1e808ee4b5f8515b78cd42410cd98c8528b3b'],
  ['gypsum-I-5000039.cif', '459cb8143bdc98a2ff26d07cdfdc7e558592b4cd0a2d33cc741c993767307d39'],
  ['calcite-9000965.cif', 'c596e4a99149426e0ec393bc53cc6048f3ab3a682f65a8da83668ea16777a112'],
  ['anorthoclase-9000856.cif', 'cb43a02d51057c2a88ce3ffdf34177ddd18a91f9052db09426b2af34535ba362'],
  ['halite-9000629.cif', '13e13dd4ffecc864efe30f4d0e3b008e670c697053bc56a4c9e50bca1bd95d61'],
  ['rutile-fullcell.cif', '6112f24df1d5b89482d463f3f02971caf60a674282701c08c892268f5e64ac66'],
]

const roots: string[] = []
function store(): ArtifactStore {
  const root = mkdtempSync(join(tmpdir(), 'mv-artifacts-'))
  roots.push(root)
  return createArtifactStore(root)
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text)

describe('content-addressed storage', () => {
  it('creates the root directory when it does not exist', async () => {
    const parent = mkdtempSync(join(tmpdir(), 'mv-artifacts-parent-'))
    roots.push(parent)
    const root = join(parent, 'nested', 'artifacts')
    const s = createArtifactStore(root)
    await s.put(bytes('data_test\n'))
    expect(existsSync(root)).toBe(true)
  })

  it('stores bytes under their SHA-256 and reports the content address', async () => {
    const s = store()
    const input = bytes('data_quartz\n_cell_length_a 4.913\n')
    const ref = await s.put(input)
    expect(ref.sha256).toMatch(/^[0-9a-f]{64}$/)
    expect(ref.storageKey).toBe(ref.sha256)
    expect(ref.byteSize).toBe(input.length)
    expect(ref.created).toBe(true)
    expect(existsSync(join(s.root, ref.sha256))).toBe(true)
  })

  it('reads back byte-identical content', async () => {
    const s = store()
    const input = new Uint8Array([0, 1, 2, 127, 128, 255, 10, 13])
    const ref = await s.put(input)
    expect(await s.read(ref.sha256)).toEqual(input)
  })

  it('returns null for an unknown hash', async () => {
    const s = store()
    expect(await s.read('c'.repeat(64))).toBeNull()
    expect(s.has('c'.repeat(64))).toBe(false)
  })

  it('reports presence through has()', async () => {
    const s = store()
    const ref = await s.put(bytes('data_test\n'))
    expect(s.has(ref.sha256)).toBe(true)
  })
})

describe('deduplication', () => {
  it('stores identical content once and reports created=false the second time', async () => {
    const s = store()
    const input = bytes('data_halite\n_cell_length_a 5.640\n')
    const first = await s.put(input)
    const second = await s.put(input)
    expect(first.created).toBe(true)
    expect(second.created).toBe(false)
    expect(second.sha256).toBe(first.sha256)
    expect(readdirSync(s.root)).toEqual([first.sha256])
  })

  it('keeps distinct content as distinct artifacts', async () => {
    const s = store()
    const a = await s.put(bytes('data_a\n'))
    const b = await s.put(bytes('data_b\n'))
    expect(a.sha256).not.toBe(b.sha256)
    expect(readdirSync(s.root).sort()).toEqual([a.sha256, b.sha256].sort())
  })

  it('does not rewrite an existing artifact', async () => {
    const s = store()
    const input = bytes('data_test\n')
    const ref = await s.put(input)
    const path = join(s.root, ref.sha256)
    const before = readFileSync(path)
    await s.put(input)
    expect(readFileSync(path)).toEqual(before)
  })
})

describe('SHA-256 integrity verification', () => {
  it('verifies an intact artifact', async () => {
    const s = store()
    const ref = await s.put(bytes('data_calcite\n'))
    expect(await s.verify(ref.sha256)).toBe(true)
  })

  it('rejects a corrupted artifact', async () => {
    const s = store()
    const input = bytes('data_calcite\n_cell_length_a 4.989\n')
    const ref = await s.put(input)
    const path = join(s.root, ref.sha256)
    const corrupted = Uint8Array.from(input)
    corrupted[10] ^= 0xff
    writeFileSync(path, corrupted)
    expect(await s.verify(ref.sha256)).toBe(false)
  })

  it('rejects a truncated artifact', async () => {
    const s = store()
    const input = bytes('data_gypsum\n_cell_length_a 6.284\n')
    const ref = await s.put(input)
    writeFileSync(join(s.root, ref.sha256), input.subarray(0, input.length - 3))
    expect(await s.verify(ref.sha256)).toBe(false)
  })

  it('reports false for a missing artifact', async () => {
    const s = store()
    expect(await s.verify('d'.repeat(64))).toBe(false)
  })

  it('refuses to link new content to a corrupted existing artifact', async () => {
    const s = store()
    const input = bytes('data_beryl\n')
    const ref = await s.put(input)
    writeFileSync(join(s.root, ref.sha256), bytes('tampered'))
    await expect(s.put(input)).rejects.toThrow(/integrity|corrupt/i)
  })
})

describe('input validation', () => {
  it('rejects empty content', async () => {
    const s = store()
    await expect(s.put(new Uint8Array(0))).rejects.toThrow(/empty/i)
  })

  const badKeys = ['../../etc/passwd', 'A'.repeat(64), 'z'.repeat(64), 'abc', '']
  for (const key of badKeys) {
    it(`refuses the unsafe storage key ${JSON.stringify(key)}`, async () => {
      const s = store()
      expect(() => s.has(key)).toThrow(/sha-?256/i)
      await expect(s.read(key)).rejects.toThrow(/sha-?256/i)
      await expect(s.verify(key)).rejects.toThrow(/sha-?256/i)
    })
  }
})

describe('regression corpus', () => {
  for (const [file, expected] of CORPUS) {
    it(`${file} hashes to the SOURCES.md checksum and round-trips`, async () => {
      const s = store()
      const original = new Uint8Array(readFileSync(join(CIF_DIR, file)))
      const ref = await s.put(original)
      expect(ref.sha256).toBe(expected)
      expect(ref.byteSize).toBe(original.length)
      expect(await s.verify(ref.sha256)).toBe(true)
      expect(await s.read(ref.sha256)).toEqual(original)
    })
  }

  it('stores the whole corpus once each, with no duplicates', async () => {
    const s = store()
    for (const [file] of CORPUS) {
      await s.put(new Uint8Array(readFileSync(join(CIF_DIR, file))))
    }
    for (const [file] of CORPUS) {
      const ref = await s.put(new Uint8Array(readFileSync(join(CIF_DIR, file))))
      expect(ref.created).toBe(false)
    }
    expect(readdirSync(s.root).length).toBe(CORPUS.length)
  })
})