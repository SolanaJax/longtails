// A promise that settles with null after `ms`. Its timer never keeps the process alive.
export const nullAfter = (ms) => new Promise((resolve) => {
  const timer = setTimeout(() => resolve(null), ms)
  timer.unref?.()
})

// `promise`, or null when it has not settled within `ms`.
export const withinMs = (promise, ms) => Promise.race([promise, nullAfter(ms)])
