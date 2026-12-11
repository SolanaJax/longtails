// Lets plain `node` resolve the `@/app/...` imports the app uses, so the data scripts can
// load the real modules. Use it as: node --import ./scripts/data-alias.mjs scripts/<file>.mjs
import { existsSync } from 'node:fs'
import { register } from 'node:module'
import { isMainThread } from 'node:worker_threads'

const ROOT = new URL('../', import.meta.url)
const EMPTY_MODULE = 'data:text/javascript,export {}'

// '@/app/lib/coingecko' is a folder with an index.js, '@/app/lib/format' is a file, and a
// path that ends in .js or .json is taken as it is.
const fileOf = (path) => {
  if (/\.([cm]?js|json)$/.test(path)) return path

  const asFile = `${ path }.js`

  return existsSync(new URL(asFile, ROOT))
    ? asFile
    : `${ path }/index.js`
}

export const resolve = (specifier, context, nextResolve) => {
  // `server-only` is a Next.js marker that plain node cannot find, so it becomes an empty module.
  if (specifier === 'server-only') return { url: EMPTY_MODULE, shortCircuit: true }
  if (!specifier.startsWith('@/')) return nextResolve(specifier, context)

  return nextResolve(new URL(fileOf(specifier.slice(2)), ROOT).href, context)
}

if (isMainThread) register(import.meta.url)
