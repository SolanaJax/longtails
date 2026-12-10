import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'

// Small JSON files that survive a restart. They live in LONGTAILS_CACHE_DIR when it is set,
// else in .cache next to the app. Some hosts only let the app write to the temp folder: there
// LONGTAILS_CACHE_DIR should point at it. When the folder cannot be written, the app keeps
// everything in memory only and says so once.
//
// The file paths are only known when the server runs, so each fs call carries Turbopack's
// ignore comment. Without it `next build` traces the whole project into the server output.

const state = {
  readOnly: false,
  warned: false
}

const defaultDir = () => path.join(/* turbopackIgnore: true */ process.cwd(), '.cache')

export const cacheDir = () => process.env.LONGTAILS_CACHE_DIR || defaultDir()

export const cacheFile = (name) => path.join(/* turbopackIgnore: true */ cacheDir(), name)

export const readJson = async (file, fallback) => {
  try {
    return JSON.parse(await readFile(/* turbopackIgnore: true */ file, 'utf8'))
  } catch {
    return fallback
  }
}

const warnOnce = (error) => {
  if (state.warned) return

  state.warned = true
  console.warn(`Longtails cache folder is not writable (${ error.code }). Keeping data in memory.`)
}

const CANNOT_WRITE = new Set(['EACCES', 'EPERM', 'EROFS', 'ENOTDIR', 'ENOSPC'])

const writeFileSafely = async (file, value) => {
  await mkdir(/* turbopackIgnore: true */ path.dirname(file), { recursive: true })

  const temp = `${ file }.${ process.pid }.tmp`
  await writeFile(/* turbopackIgnore: true */ temp, JSON.stringify(value))
  await rename(/* turbopackIgnore: true */ temp, file)
}

// Writes to one file go one after another.
const writes = new Map()

// Writes through a temp file, so a crash never leaves half a file behind. Never throws.
export const writeJson = (file, value) => {
  if (state.readOnly) return Promise.resolve()

  const previous = writes.get(file) ?? Promise.resolve()

  const next = previous
    .then(() => writeFileSafely(file, value))
    .catch((error) => {
      if (!CANNOT_WRITE.has(error?.code)) return

      state.readOnly = true
      warnOnce(error)
    })
    .finally(() => {
      if (writes.get(file) === next) writes.delete(file)
    })

  writes.set(file, next)

  return next
}

export const isMemoryOnly = () => state.readOnly

// For tests: try writing again.
export const resetStore = () => {
  state.readOnly = false
  state.warned = false
}
