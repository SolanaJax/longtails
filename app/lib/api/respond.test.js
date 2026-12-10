import { describe, expect, it } from 'vitest'
import { GENERIC_ERROR, streamLines } from '@/app/lib/api/respond'
import { plainError } from '@/app/lib/solana/errors'

const linesOf = async (response) => (await response.text())
  .split('\n')
  .filter(Boolean)
  .map((line) => JSON.parse(line))

describe('streamLines', () => {
  it('sends one JSON line per value', async () => {
    const response = streamLines(async (send) => {
      send({ phase: 'quick' })
      send({ phase: 'full' })
    })

    expect(response.headers.get('content-type')).toContain('application/x-ndjson')
    expect(await linesOf(response)).toEqual([{ phase: 'quick' }, { phase: 'full' }])
  })

  it('ends with a plain error line, never the raw message', async () => {
    const plain = streamLines(async () => {
      throw plainError('That wallet does not look right.')
    })

    const raw = streamLines(async () => {
      throw new Error('fetch failed https://rpc.example/?api-key=secret')
    })

    expect(await linesOf(plain)).toEqual([{ error: 'That wallet does not look right.' }])
    expect(await linesOf(raw)).toEqual([{ error: GENERIC_ERROR }])
  })

  it('writes nothing more once the browser has gone away', async () => {
    let release
    const waiting = new Promise((resolve) => {
      release = resolve
    })

    const outcome = { finished: false, failed: null }
    const response = streamLines(async (send) => {
      send({ phase: 'quick' })
      await waiting

      try {
        send({ phase: 'full' })
        outcome.finished = true
      } catch (error) {
        outcome.failed = error
      }

      throw new Error('late failure')
    })

    const reader = response.body.getReader()
    await reader.read()
    await reader.cancel()
    release()
    await new Promise((resolve) => setTimeout(resolve, 10))

    expect(outcome).toEqual({ finished: true, failed: null })
  })
})
