// Sixteen cells per stride, with a second pose halfway through each two-cell step.
export const phaseOf = (distance) => Math.floor(Math.abs(distance) / 2) % 8

export const stepAt = (node, distance, left = false, gait = 'walk') => {
  const cell = Math.round(Math.abs(distance))
  const phase = String(phaseOf(cell))
  const half = String(cell % 2)
  if (node.dataset.half !== half) node.dataset.half = half
  if (node.dataset.step !== phase) node.dataset.step = phase
  if (node.dataset.gait !== gait) node.dataset.gait = gait
  if (left !== node.hasAttribute('data-west')) node.toggleAttribute('data-west', left)
}

export const stopSteps = (node) => {
  delete node.dataset.gait
  delete node.dataset.half
  delete node.dataset.step
  delete node.dataset.west
}

// Match the distance clock to the last painted keyframe of a stepped trip.
export const travelAt = (frames, portion, length) => {
  const count = frames.length - 1
  const frame = Math.floor(Math.min(1, Math.max(0, portion)) * count)

  return length * frame / count
}
