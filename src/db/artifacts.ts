import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export interface ArtifactRef {
  sha256: string
  storageKey: string
  byteSize: number
  created: boolean
}

export interface ArtifactStore {
  readonly root: string
  put(bytes: Uint8Array): Promise<ArtifactRef>
  read(sha256: string): Promise<Uint8Array | null>
  verify(sha256: string): Promise<boolean>
  has(sha256: string): boolean
}

const SHA256_RE = /^[0-9a-f]{64}$/

// The key becomes a filesystem path, so it is validated before any join: an
// unchecked key would let a caller escape the artifact root.
function pathFor(root: string, sha256: string): string {
  if (!SHA256_RE.test(sha256)) {
    throw new Error(`Invalid SHA-256 storage key: ${JSON.stringify(sha256)}`)
  }
  return join(root, sha256)
}

async function sha256HexBytes(bytes: Uint8Array): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export function createArtifactStore(root: string): ArtifactStore {
  return {
    root,

    async put(input: Uint8Array): Promise<ArtifactRef> {
      if (input.length === 0) throw new Error('Refusing to store an empty artifact.')
      const sha256 = await sha256HexBytes(input)
      const path = pathFor(root, sha256)
      mkdirSync(root, { recursive: true })
      if (existsSync(path)) {
        const stored = await sha256HexBytes(new Uint8Array(readFileSync(path)))
        if (stored !== sha256) {
          throw new Error(
            `Artifact integrity failure for ${sha256}: the stored bytes hash to ${stored}. Refusing to reuse a corrupt artifact.`,
          )
        }
        return { sha256, storageKey: sha256, byteSize: input.length, created: false }
      }
      writeFileSync(path, input)
      return { sha256, storageKey: sha256, byteSize: input.length, created: true }
    },

    async read(sha256: string): Promise<Uint8Array | null> {
      const path = pathFor(root, sha256)
      if (!existsSync(path)) return null
      return new Uint8Array(readFileSync(path))
    },

    async verify(sha256: string): Promise<boolean> {
      const path = pathFor(root, sha256)
      if (!existsSync(path)) return false
      return (await sha256HexBytes(new Uint8Array(readFileSync(path)))) === sha256
    },

    has(sha256: string): boolean {
      return existsSync(pathFor(root, sha256))
    },
  }
}