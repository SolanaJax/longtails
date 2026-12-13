// One timer per mounted view. Keep the due time while hidden, so switching tabs briefly
// never triggers extra requests. An in-flight load can finish after cleanup.
export const pollWhileVisible = (load, nextWait) => {
  let stopped = false
  let running = false
  let due = 0
  let timer

  const sync = () => {
    clearTimeout(timer)
    if (stopped || running || document.hidden) return

    const wait = due - Date.now()
    if (wait > 0) timer = setTimeout(sync, wait)
    else run()
  }

  const run = async () => {
    running = true
    try {
      await load()
    } finally {
      running = false
      if (!stopped) {
        due = Date.now() + nextWait()
        sync()
      }
    }
  }

  document.addEventListener('visibilitychange', sync)
  sync()

  return () => {
    stopped = true
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', sync)
  }
}
