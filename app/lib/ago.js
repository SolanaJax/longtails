import { MINUTE, formatDuration } from '@/app/lib/format'

// 'just now', '3 minutes ago'. Null when either time is missing.
export const agoText = (then, now) => {
  if (!Number.isFinite(then) || !Number.isFinite(now)) return null

  const elapsed = Math.max(0, now - then)

  return elapsed < MINUTE
    ? 'just now'
    : `${ formatDuration(elapsed) } ago`
}
