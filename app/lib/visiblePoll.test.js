import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { pollWhileVisible } from '@/app/lib/visiblePoll'

const visibility = (hidden) => {
  document.hidden = hidden
  document.dispatchEvent(new Event('visibilitychange'))
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('document', new EventTarget())
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('does no work while hidden, catches up once and preserves a recent load', async () => {
  visibility(true)
  const load = vi.fn()
  const stop = pollWhileVisible(load, () => 60_000)
  await vi.advanceTimersByTimeAsync(600_000)
  expect(load).not.toHaveBeenCalled()

  visibility(false)
  await vi.advanceTimersByTimeAsync(5_000)
  visibility(true)
  visibility(false)
  expect(load).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(55_000)
  expect(load).toHaveBeenCalledTimes(2)
  visibility(true)
  await vi.advanceTimersByTimeAsync(600_000)
  visibility(false)
  expect(load).toHaveBeenCalledTimes(3)
  stop()
})

it('never overlaps loads or restarts when a stopped load finishes', async () => {
  const pending = Promise.withResolvers()
  const load = vi.fn(() => pending.promise)
  const stop = pollWhileVisible(load, () => 5_000)
  visibility(true)
  visibility(false)
  stop()
  pending.resolve()
  await vi.advanceTimersByTimeAsync(60_000)
  visibility(false)
  expect(load).toHaveBeenCalledTimes(1)
  expect(vi.getTimerCount()).toBe(0)
})
