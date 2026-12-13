const FRAME_MS = 60

// Snap every frame, including the last one. Interpolating a short trip produces subpixels
// even when both ends are on the grid.
export const travelFrames = (from, to, duration) => {
  const count = Math.max(1, Math.round(duration / FRAME_MS))
  const at = (start, end, frame) => Math.round(start + (end - start) * frame / count)

  return Array.from({ length: count + 1 }, (_, frame) => {
    const x = at(from.x, to.x, frame)
    const y = at(from.y, to.y, frame)

    return { transform: `translate(${ x }px, ${ y }px)`, easing: 'step-end' }
  })
}
