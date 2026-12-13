const drivers = new WeakMap()

export const bindSprite = (node, update) => {
  drivers.set(node, update)

  return () => drivers.delete(node)
}

export const showPose = (node, action, west = false, tick = 0) => {
  const slot = node.querySelector('[data-performer]')
  if (!slot) return

  const key = [action, west, tick].join('/')
  if (slot.dataset.command === key) return

  slot.dataset.command = key
  drivers.get(slot)?.({ action, west, tick })
}

export const stepAt = (node, frame, west = false, gait = 'walk') => {
  if (node.dataset.gait !== gait) node.dataset.gait = gait
  node.toggleAttribute('data-west', west)
  showPose(node, gait, west, Math.floor(frame) % 8)
}

export const stopSteps = (node) => {
  delete node.dataset.gait
  delete node.dataset.west
  showPose(node, null)
}
