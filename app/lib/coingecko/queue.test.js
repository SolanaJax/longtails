import { afterEach, describe, expect, it, vi } from 'vitest'
import { PRIORITY, createQueue } from '@/app/lib/coingecko/queue'

const later = () => new Promise((resolve) => setTimeout(resolve, 0))

afterEach(() => vi.useRealTimers())

describe('createQueue', () => {
  it('starts no more than perMinute calls in any minute', async () => {
    vi.useFakeTimers()

    const queue = createQueue({ gapMs: 0, perMinute: 3 })
    const starts = []
    const task = () => starts.push(Date.now())
    const all = Promise.all([1, 2, 3, 4].map(() => queue.run(task)))

    await vi.advanceTimersByTimeAsync(1_000)
    expect(starts).toHaveLength(3)

    await vi.advanceTimersByTimeAsync(60_000)
    await all

    expect(starts).toHaveLength(4)
    expect(starts[3] - starts[0]).toBeGreaterThanOrEqual(60_000)
  })

  it('starts the most urgent waiting call first', async () => {
    const queue = createQueue({ gapMs: 5 })
    const order = []
    const task = (name) => () => order.push(name)

    await Promise.all([
      queue.run(task('first'), { priority: PRIORITY.detail }),
      queue.run(task('detail'), { priority: PRIORITY.detail }),
      queue.run(task('background'), { priority: PRIORITY.background }),
      queue.run(task('market'), { priority: PRIORITY.market })
    ])

    expect(order).toEqual(['market', 'first', 'detail', 'background'])
  })

  it('spaces out the start of each call', async () => {
    const queue = createQueue({ gapMs: 30 })
    const starts = []
    const task = () => starts.push(Date.now())

    await Promise.all([queue.run(task), queue.run(task), queue.run(task)])

    expect(starts[2] - starts[0]).toBeGreaterThanOrEqual(55)
  })

  it('drops a waiting call whose signal aborted, without using a gap', async () => {
    const queue = createQueue({ gapMs: 20 })
    const controller = new AbortController()
    const ran = []

    const first = queue.run(() => ran.push('first'))
    const dropped = queue.run(() => ran.push('dropped'), { signal: controller.signal })
    const last = queue.run(() => ran.push('last'))
    controller.abort()

    await expect(dropped).rejects.toMatchObject({ name: 'AbortError' })
    await Promise.all([first, last])

    expect(ran).toEqual(['first', 'last'])
  })

  it('waits longer after a pause', async () => {
    const queue = createQueue({ gapMs: 0 })
    await queue.run(later)

    queue.pause(60)
    const started = Date.now()
    await queue.run(() => null)

    expect(Date.now() - started).toBeGreaterThanOrEqual(55)
  })

  it('passes errors through', async () => {
    const queue = createQueue({ gapMs: 0 })

    await expect(queue.run(() => {
      throw new Error('boom')
    })).rejects.toThrow('boom')
  })
})
