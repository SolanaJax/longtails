import 'server-only'

// Server only: these call the Coingecko API with the key. Tests import build.js directly.
export {
  buildHabitat,
  buildTokenView,
  deadHoldingsOf,
  quickTokenCard
} from '@/app/lib/habitat/build'
