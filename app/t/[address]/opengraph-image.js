import sharp from 'sharp'
import { planOf } from '@/app/lib/coingecko'
import { cachedLogoPixelsOf, paletteOf } from '@/app/lib/palette'
import { tokenViewOf } from '@/app/lib/habitat/summary'
import { LOGO_STATE } from '@/app/components/shell/LogoPet'
import { isUnlistedCard } from '@/app/lib/care/book'
import { CARD_SIZE, shareCardSvg } from '@/app/lib/share/card'
import { logoDataUrl } from '@/app/lib/share/logo'
import { isSolanaAddress } from '@/app/lib/solana/address'
import { PREVIEW_WAIT_MS, cardWithin } from '@/app/t/[address]/quick'

export const alt = 'A Solana token drawn as a pet, with its mood and health'
export const size = CARD_SIZE
export const contentType = 'image/png'

// Shown when the token is unknown or the API is too slow for a link preview. It makes no claim
// about the token, so it has no mood, stage or health on it. Its coin shows "?", since a coin
// without a logo shows the symbol's first letter; the card does not print a placeholder's symbol.
const UNKNOWN_PET = {
  ...LOGO_STATE,
  name: 'A token as a pet',
  symbol: '?',
  headline: 'Open the link to see how this token is doing today.',
  vitals: [],
  placeholder: true
}

// Coingecko does not list it, so there are no numbers to show. Never drawn as a ghost.
const UNLISTED_PET = {
  ...UNKNOWN_PET,
  name: 'Unknown to CoinGecko',
  headline: 'CoinGecko does not know this token, so there is no pet to show for it.'
}

const stateFor = async (address) => {
  if (!isSolanaAddress(address)) return UNKNOWN_PET

  const card = await cardWithin(address, PREVIEW_WAIT_MS)
  if (!card) return UNKNOWN_PET
  if (isUnlistedCard(card)) return UNLISTED_PET

  const { state } = tokenViewOf({ plan: planOf(), phase: 'quick', card, now: null }).card

  // The quick card may come before the logo's colours are known, and a pet without them is grey.
  const [imageUrl, palette] = await Promise.all([
    logoDataUrl(state.imageUrl),
    state.palette ?? paletteOf(state.imageUrl)
  ])

  // The logo's pixel picture is made by the same download as its colours.
  const logoPixels = state.logoPixels ?? cachedLogoPixelsOf(state.imageUrl)

  return { ...state, imageUrl, palette, logoPixels }
}

export default async function Image({ params }) {
  const { address } = await params
  const state = await stateFor(address)
  const png = await sharp(Buffer.from(shareCardSvg(state))).png().toBuffer()

  return new Response(png, {
    headers: {
      'content-type': contentType,
      'cache-control': 'public, max-age=300, s-maxage=300'
    }
  })
}
