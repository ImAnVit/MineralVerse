import type { ProvenanceKind } from '../types/mineral'

// Diffraction / refinement metadata that establishes an experimental origin.
const DIFFRACTION_TAGS = [
  '_diffrn_radiation_wavelength',
  '_diffrn_radiation_type',
  '_diffrn_ambient_temperature',
  '_diffrn_ambient_pressure',
  '_refine_ls_R_factor_all',
  '_refine_ls_R_factor_gt',
  '_refine_ls_number_reflns',
  '_refine_ls_goodness_of_fit_all',
  '_exptl_crystal_density_diffrn',
]

const THEORY_RE =
  /dft|ab\s*initio|first[-\s]*principles|vasp|castep|quantum\s*espresso|gaussian|wien2k|siesta|cp2k|hartree|density[-\s]*functional|crystal\d/i

export interface ProvenanceClassification {
  kind: ProvenanceKind
  evidence: string
}

const present = (tags: Record<string, string>, t: string): boolean => {
  const v = tags[t]
  return v !== undefined && v !== '?' && v !== '.' && v.trim() !== ''
}

// Metadata-driven classification. Experimental requires positive diffraction /
// refinement evidence; calculated requires computing metadata with no diffraction
// evidence; everything else is unknown. Never defaults to experimental.
export function classifyProvenance(tags: Record<string, string>): ProvenanceClassification {
  const diffraction = DIFFRACTION_TAGS.filter((t) => present(tags, t))
  if (diffraction.length > 0) {
    return {
      kind: 'experimental',
      evidence: `Diffraction/refinement metadata present (${diffraction.join(', ')}).`,
    }
  }
  const computing = Object.keys(tags).filter((k) => k.startsWith('_computing_') && present(tags, k))
  if (computing.length > 0) {
    const solution = tags['_computing_structure_solution'] ?? ''
    const theory = THEORY_RE.test(solution) || computing.some((k) => THEORY_RE.test(tags[k]))
    return {
      kind: 'calculated',
      evidence: theory
        ? `Computational structure-solution metadata indicates a first-principles calculation (${solution || computing.join(', ')}); no diffraction tags.`
        : `Computing metadata present (${computing.join(', ')}) with no diffraction tags; treated as calculated.`,
    }
  }
  return {
    kind: 'unknown',
    evidence: 'No diffraction or computational metadata found; origin not established from the file.',
  }
}

// Isomorphic SHA-256: global Web Crypto is available in browsers and Node >= 18
// (including the Vitest runtime), so no node:crypto import is bundled.
export async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text)
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// Retrieval date from the COD/SVN header directive "#$Date: YYYY-MM-DD ...".
export function extractRetrieved(rawCif: string): string | undefined {
  const m = /#\$Date:\s*(\d{4}-\d{2}-\d{2})/.exec(rawCif)
  return m ? m[1] : undefined
}

// Licence / usage statement carried verbatim in the database header comments.
// Captured as-is (whitespace normalized); never fabricated when absent.
export function extractLicense(rawCif: string): string | undefined {
  const header = rawCif.split(/^data_/m)[0]
  const comments = header
    .split(/\r?\n/)
    .filter((l) => l.startsWith('#') && !l.startsWith('#$'))
    .map((l) => l.replace(/^#\s?/, ''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
  const usage = /The file may be used.*?obtained\./i.exec(comments)
  if (usage) return usage[0]
  const cc = /Creative Commons[^.]*\./i.exec(comments)
  if (cc) return cc[0]
  const pd = /placed in the public domain[^.]*\./i.exec(comments)
  if (pd) return pd[0]
  return undefined
}

export function codSourceUrl(id: string): string {
  return `https://www.crystallography.net/cod/${id}.html`
}