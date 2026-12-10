import { readFileSync } from 'node:fs'
import { vi } from 'vitest'

// Test helpers only. Fixtures are trimmed real responses, except the docs-*.json files,
// which follow the examples on docs.coingecko.com for endpoints we could not call.

const DIR = new URL('./', import.meta.url)

export const fixture = (name) => JSON.parse(readFileSync(new URL(name, DIR), 'utf8'))

const reply = ({ status = 200, body = {}, headers = {} }) => {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers }
  })
}

const matches = (route, url, init) => {
  if (route.method && route.method !== (init?.method ?? 'GET')) return false
  if (route.rpc) return JSON.parse(init?.body ?? '{}').method === route.rpc

  return route.url instanceof RegExp
    ? route.url.test(url)
    : url.includes(route.url)
}

/**
 * Replaces global fetch. Each route is { url: string|RegExp } or { rpc: methodName }, with
 * `respond(url, init)` returning { status, body, headers } or a Response. Unmatched calls
 * get a 404.
 * @returns {{ calls: { url: string, init: object }[] }}
 */
export const mockFetch = (routes) => {
  const calls = []

  vi.stubGlobal('fetch', vi.fn(async (input, init) => {
    const url = String(input)
    calls.push({ url, init })

    const route = routes.find((candidate) => matches(candidate, url, init))
    if (!route) return reply({ status: 404, body: { errors: [{ status: '404' }] } })

    const result = await route.respond(url, init)

    return result instanceof Response
      ? result
      : reply(result)
  }))

  return { calls }
}

export const ok = (body) => () => ({ status: 200, body })
