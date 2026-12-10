/**
 * Ties a streamed answer to the browser that asked for it. `signal` aborts when the request
 * is aborted (the tab closed or moved on) or when a line can no longer be sent, so the
 * builder stops making API calls for nobody. `sendWhileOpen` drops lines after that instead
 * of throwing.
 * @param {Request} request
 * @param {(value: unknown) => void} send
 */
export const stopWhenGone = (request, send) => {
  const controller = new AbortController()
  const stop = () => controller.abort()

  if (request.signal?.aborted) stop()
  else request.signal?.addEventListener('abort', stop, { once: true })

  const sendWhileOpen = (value) => {
    if (controller.signal.aborted) return

    try {
      send(value)
    } catch {
      stop()
    }
  }

  return { signal: controller.signal, sendWhileOpen }
}
