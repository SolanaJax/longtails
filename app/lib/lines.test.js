import { expect, it } from 'vitest'
import { streamLines } from '@/app/lib/api/respond'
import { stopWhenGone } from '@/app/lib/habitat/stream'
import { readLines } from '@/app/lib/lines'

it('rejects empty streams so the loading screen can offer a retry', async () => {
  await expect(readLines(new Response('  \n'), () => {})).rejects.toThrow('Empty response')
})

it('cancels the upstream build when the client rejects an early phase', async () => {
  const request = new Request('https://example.test')
  let signal
  const response = streamLines(async (send, cancelled) => {
    const open = stopWhenGone(request, send, cancelled)
    signal = open.signal
    open.sendWhileOpen({ phase: 'quick' })
    await new Promise((resolve) => signal.addEventListener('abort', resolve, { once: true }))
  })

  const reject = () => { throw new Error('bad phase') }

  await expect(readLines(response, reject)).rejects.toThrow('bad phase')
  expect(signal.aborted).toBe(true)
  expect(request.signal.aborted).toBe(false)
  expect(response.body.locked).toBe(false)
})
