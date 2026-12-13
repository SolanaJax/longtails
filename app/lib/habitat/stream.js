/**
 * Ties a streamed answer to the browser that asked for it. `signal` aborts when the request
 * is aborted (the tab closed or moved on) or when a line can no longer be sent, so the
 * builder stops making API calls for nobody. `sendWhileOpen` drops lines after that instead
 * of throwing.
 * @param {Request} request
 * @param {(value: unknown) => void} send
 * @param {AbortSignal} cancelled Response reader closed without aborting the request
 */
export const stopWhenGone = (request, send, cancelled) => {
  const controller = new AbortController()
  const stop = () => controller.abort()

  const signal = AbortSignal.any([controller.signal, request.signal, cancelled].filter(Boolean))

  const sendWhileOpen = (value) => {
    if (signal.aborted) return

    try {
      send(value)
    } catch {
      stop()
    }
  }

  return { signal, sendWhileOpen }
}
