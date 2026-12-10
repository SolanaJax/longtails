import sharp from 'sharp'
import { shareImageSvg } from '@/app/lib/share/image'
import { IMAGE_SIZE } from '@/app/lib/share/links'
import { cardViewOf } from '@/app/lib/share/view'

export const alt = 'A moment from Longtails, a game where your coins are little pets'
export const size = IMAGE_SIZE
export const contentType = 'image/png'

// The code is the whole card, so the same code always draws the same picture.
const CACHE = 'public, max-age=86400, s-maxage=86400'

export default async function Image({ params }) {
  const { code } = await params
  const svg = shareImageSvg(cardViewOf(code))
  const png = await sharp(Buffer.from(svg)).png().toBuffer()

  return new Response(png, {
    headers: {
      'content-type': contentType,
      'cache-control': CACHE
    }
  })
}
