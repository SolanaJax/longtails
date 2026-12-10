import 'server-only'
import sharp from 'sharp'

const LOGO_WAIT_MS = 3_000
const LOGO_PIXELS = 128
const MAX_LOGO_BYTES = 2_000_000

const isWebUrl = (value) => typeof value === 'string' && value.startsWith('https://')

// sharp cannot fetch images inside an SVG, so the token logo goes in as a data URL. Null when
// the logo is missing, slow or broken: the pet then wears its symbol instead.
export const logoDataUrl = async (url) => {
  if (!isWebUrl(url)) return null

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(LOGO_WAIT_MS) })
    if (!response.ok) return null

    const bytes = Buffer.from(await response.arrayBuffer())
    if (bytes.length > MAX_LOGO_BYTES) return null

    const png = await sharp(bytes)
      .resize(LOGO_PIXELS, LOGO_PIXELS, { fit: 'cover' })
      .png()
      .toBuffer()

    return `data:image/png;base64,${ png.toString('base64') }`
  } catch {
    return null
  }
}
