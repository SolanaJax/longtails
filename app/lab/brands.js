import { kindOf, SPECIES } from '@/app/lib/pet/kind'
import { samplePet } from '@/app/lab/samples'

// Real tokens for the lab: their real logos, and the palettes paletteFromImage gives for those
// logos. The kind comes from kindOf, the same as on a real wallet.

const IMAGES = 'https://coin-images.coingecko.com/coins/images'

export const BRANDS = [
  {
    name: 'Bonk',
    symbol: 'BONK',
    imageUrl: `${ IMAGES }/28600/large/bonk.jpg`,
    palette: ['#f19002', '#fdd003', '#f3aa4e', '#b56e15', '#764e29']
  },
  {
    name: 'dogwifhat',
    symbol: 'WIF',
    imageUrl: `${ IMAGES }/33566/large/dogwifhat.jpg`,
    palette: ['#a6998c', '#8b7355', '#eaad8f', '#4e3118', '#110e09']
  },
  {
    name: 'POPCAT',
    symbol: 'POPCAT',
    imageUrl: `${ IMAGES }/33760/large/image.jpg`,
    palette: ['#eedfdc', '#321412', '#ab928e', '#744d49']
  },
  {
    name: 'Pudgy Penguins',
    symbol: 'PENGU',
    imageUrl: `${ IMAGES }/52622/large/PUDGY_PENGUINS_PENGU_PFP.png`,
    palette: ['#eff9fb', '#8cb4fd', '#6e91d1', '#54688f', '#cad0d0']
  },
  {
    name: 'cat in a dogs world',
    symbol: 'MEW',
    imageUrl: `${ IMAGES }/36440/large/MEW.png`,
    palette: ['#ee1c24', '#f4b8d2', '#fcfcfc', '#e84b51', '#ec8c90']
  },
  {
    name: 'USD Coin',
    symbol: 'USDC',
    address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    imageUrl: `${ IMAGES }/6319/large/USDC.png`,
    palette: ['#0951be', '#598ad3', '#fafbfd', '#98b6e3']
  },
  {
    name: 'Wrapped SOL',
    symbol: 'SOL',
    address: 'So11111111111111111111111111111111111111112',
    imageUrl: `${ IMAGES }/21629/large/solana.jpg`,
    palette: ['#508dcb', '#000000', '#366f90', '#8959f6', '#184a4b']
  },
  {
    name: 'Jupiter',
    symbol: 'JUP',
    imageUrl: `${ IMAGES }/34188/large/jup.png`,
    palette: ['#101627', '#37ced3', '#8fecab', '#ccfc90', '#2d504f']
  },
  {
    name: 'Pyth Network',
    symbol: 'PYTH',
    imageUrl: `${ IMAGES }/31924/large/pyth.png`,
    palette: ['#e6dafe', '#171627', '#484459', '#9790aa']
  },
  {
    name: 'Fartcoin',
    symbol: 'FARTCOIN',
    imageUrl: `${ IMAGES }/50891/large/fart.jpg`,
    palette: ['#141414', '#423c42', '#1b1c1b']
  },
  {
    name: 'Goatseus Maximus',
    symbol: 'GOAT',
    imageUrl: `${ IMAGES }/50717/large/GOAT_LOGO_NEW.jpg`,
    palette: ['#040505', '#29322e', '#060706']
  },
  {
    name: 'Peanut the Squirrel',
    symbol: 'PNUT',
    imageUrl: `${ IMAGES }/51301/large/Peanut_the_Squirrel.png`,
    palette: ['#5392c9', '#b0d1eb', '#6c3514', '#311508', '#d1af8f']
  },
  {
    name: 'OFFICIAL TRUMP',
    symbol: 'TRUMP',
    imageUrl: `${ IMAGES }/53746/large/trump.png`,
    palette: ['#ead58e', '#0c0c0c', '#b6a772', '#716a4e', '#f1eed3']
  },
  {
    name: 'CatCut',
    symbol: 'CatCut',
    imageUrl: 'https://assets.geckoterminal.com/uaulcjax7ga5py83y9b0xyoji08l',
    palette: ['#cab8ac', '#fab887', '#f7f6f6', '#998a8a', '#6b572c']
  },
  {
    name: 'Santa',
    symbol: 'Snta',
    imageUrl: 'https://assets.geckoterminal.com/27k4vx536pbwbd0meg97e3kv0s11',
    palette: ['#6e0609', '#af8a76', '#6b534a', '#d0b3aa', '#ab0f18']
  },
  {
    name: 'Logo still loading',
    symbol: 'WAIT',
    imageUrl: `${ IMAGES }/28600/large/bonk.jpg`,
    palette: null
  }
]

export const brandPet = (brand, options = {}) => ({
  ...samplePet({ seed: brand.symbol.length * 7, ...options }),
  address: brand.address ?? `brand-${ brand.symbol }`,
  name: brand.name,
  symbol: brand.symbol,
  imageUrl: brand.imageUrl,
  palette: brand.palette,
  kind: kindOf(brand)
})

const SPECIES_PALETTES = ['bonk', 'violet', 'jupiter', 'rose', 'sea', 'lilac', 'dog', 'neon']

// One sample per species, each in a different palette, so colour never hides the shape.
export const speciesPet = (species, options = {}) => {
  const index = SPECIES.indexOf(species)
  const palette = SPECIES_PALETTES[index % SPECIES_PALETTES.length]

  return {
    ...samplePet({ seed: 100 + index, palette, ...options }),
    kind: { species, items: options.items ?? [] }
  }
}
