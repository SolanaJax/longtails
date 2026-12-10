// Errors whose words came from our own server, which writes them for people. Anything else
// (a dropped connection, broken JSON) gets the caller's own plain words instead.
export const serverError = (message) => Object.assign(new Error(message), { fromServer: true })

export const plainMessage = (problem, fallback) => {
  return problem?.fromServer && problem.message ? problem.message : fallback
}

// Reads an NDJSON response (one JSON object per line) and calls `onLine` for each object as
// soon as it arrives, so the habitat can show the quick pass before the full one is done.
export const readLines = async (response, onLine) => {
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  const flush = (text) => {
    const trimmed = text.trim()
    if (trimmed) onLine(JSON.parse(trimmed))
  }

  while (true) {
    const { value, done } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })

    const lines = buffer.split('\n')
    buffer = lines.pop()
    lines.forEach(flush)
  }

  flush(buffer + decoder.decode())
}
