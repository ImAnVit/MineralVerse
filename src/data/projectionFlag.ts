export type ProjectionPath = 'legacy' | 'database'

// The legacy path stays the default until the database projection passes its
// acceptance gates AND a browser SQLite host exists (P1.8). Flipping this flag is
// the whole rollback: no code revert, no data migration, legacy key untouched.
export const DEFAULT_PROJECTION_PATH: ProjectionPath = 'legacy'

let current: ProjectionPath = DEFAULT_PROJECTION_PATH

export function getProjectionPath(): ProjectionPath {
  return current
}

export function setProjectionPath(path: ProjectionPath): void {
  if (path !== 'legacy' && path !== 'database') {
    throw new Error(`Unknown projection path: ${String(path)}`)
  }
  current = path
}

export function resetProjectionPath(): void {
  current = DEFAULT_PROJECTION_PATH
}

// Both thunks are injected by the caller, so this module never imports src/db
// and stays bundleable for the browser. A failing projector propagates: silently
// substituting the legacy record would hide a broken projection.
export async function selectRecord<T>(paths: {
  legacy: () => T | Promise<T>
  database: () => T | Promise<T>
}): Promise<T> {
  return current === 'database' ? paths.database() : paths.legacy()
}