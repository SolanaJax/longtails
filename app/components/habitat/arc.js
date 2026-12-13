// Fixed positions keep small sprites on whole pixels, even on high refresh rate displays.
const STEPS = 14

export const arcFrames = (from, to) => {
  const lift = Math.min(64, Math.max(0, Math.min(from.y, to.y) - 18))

  return Array.from({ length: STEPS + 1 }, (_, step) => {
    const t = step / STEPS
    const x = Math.round(from.x + (to.x - from.x) * t)
    const y = Math.round(from.y + (to.y - from.y) * t - 4 * lift * t * (1 - t))

    return { transform: `translate(${ x }px, ${ y }px)`, easing: 'step-end' }
  })
}
