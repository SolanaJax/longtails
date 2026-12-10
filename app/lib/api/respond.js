import { isPlainError } from '@/app/lib/solana/errors'

// How the API answers. Only plain messages written for people ever reach the browser: an
// upstream error can carry the RPC URL or a raw API message, so it becomes a generic line.

export const GENERIC_ERROR = 'Something went wrong on our side. Please try again in a minute.'

const NO_STORE = { 'cache-control': 'no-store' }

export const plainMessageOf = (error, fallback = GENERIC_ERROR) => {
  return isPlainError(error)
    ? error.message
    : fallback
}

export const jsonOk = (body) => Response.json(body, { headers: NO_STORE })

export const jsonError = (message, status) => {
  return Response.json({ error: message }, { status, headers: NO_STORE })
}

// A plain error is the visitor's request we cannot do (400). Anything else failed upstream (502).
export const failureResponse = (error) => {
  const status = isPlainError(error) ? 400 : 502

  return jsonError(plainMessageOf(error), status)
}

export const readJsonBody = async (request) => {
  try {
    return await request.json()
  } catch {
    return null
  }
}

const encoder = new TextEncoder()

const lineOf = (value) => encoder.encode(`${ JSON.stringify(value) }\n`)

/**
 * Streams one JSON object per line (NDJSON), so the browser can show each pass as it lands.
 * `run(send)` calls `send(value)` for every line. A failure after the first line becomes a
 * last line with a plain `error`, because the status code was already sent. Once the browser
 * goes away, nothing more is written: `send` does nothing and no error line follows.
 */
export const streamLines = (run) => {
  let gone = false

  const body = new ReadableStream({
    start: async (controller) => {
      const send = (value) => {
        if (!gone) controller.enqueue(lineOf(value))
      }

      try {
        await run(send)
      } catch (error) {
        send({ error: plainMessageOf(error) })
      }

      if (!gone) controller.close()
    },
    cancel: () => {
      gone = true
    }
  })

  return new Response(body, {
    headers: {
      ...NO_STORE,
      'content-type': 'application/x-ndjson; charset=utf-8'
    }
  })
}
