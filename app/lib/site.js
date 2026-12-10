const WEB_PROTOCOLS = ['http:', 'https:']

const urlOrNull = (text) => {
  try {
    return new URL(text)
  } catch {
    return null
  }
}

// The site's public address for link previews, from the SITE_URL setting. Null when it is
// missing or not a web address, so Next picks its own default (the Vercel address on Vercel).
export const metadataBaseOf = (raw) => {
  const text = raw?.trim()
  if (!text) return null

  const url = urlOrNull(text)

  return url && WEB_PROTOCOLS.includes(url.protocol) ? url : null
}
