import { sleep } from '@/app/lib/solana/rpc'

/**
 * Spaces out calls to one service across the whole server. Each caller books the next free
 * slot and waits for it. When that wait would be longer than `maxWaitMs`, the turn resolves to
 * false at once, so a crowd gets a quick "busy" instead of a long hang.
 * @param {{ gapMs: () => number, maxWaitMs: number, now?: () => number,
 *   wait?: (ms: number) => Promise<void> }} options
 */
export const createPacer = ({ gapMs, maxWaitMs, now = Date.now, wait = sleep }) => {
  let nextFreeAt = 0

  return async () => {
    const at = now()
    const startAt = Math.max(at, nextFreeAt)
    const waitMs = startAt - at
    if (waitMs > maxWaitMs) return false

    nextFreeAt = startAt + gapMs()
    await wait(waitMs)

    return true
  }
}
