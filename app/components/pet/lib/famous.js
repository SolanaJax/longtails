// Well-known Solana coins, drawn the way their fans know them. Keyed by mint, which a copycat
// token cannot reuse, so a real wallet holding BONK gets the same Bonk as the popular habitat.
// Every coin not in here keeps the pet its name, logo and seed give it.
//
// Each row only says what differs from that:
// - `species`: the animal, in place of the one its name gives (pet/kind.js)
// - `palette`: its brand colours, strongest first, in place of the ones read from its logo
// - `parts`: the plain pet's ears, tail or marking (hero/coinParts.js), in place of the seed's
// - `ears`: a second brand colour for the plain pet's ears and marking, a hex or 'cream'
// - `hat`: the dog's own hat, drawn its way (hero/things.js BRAND_HATS)
// - `body` and `marking`: a classic animal's body tones and marking (pixel/tone.js, body.js)
// - `fins`: 'body' draws a classic animal's fins and tail in its body colour, not the accent

const FAMOUS = {
  // SOL: its purple to green gradient, as a purple pet with green ears and stripes.
  So11111111111111111111111111111111111111112: {
    palette: ['#9945ff', '#14f195', '#19fb9b'],
    parts: { ears: 'long', marking: 'stripes' },
    ears: '#14f195'
  },

  // USDC: Circle blue with the white of its logo down its face.
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: {
    parts: { ears: 'round', marking: 'blaze' }
  },

  // JitoSOL: Jito green, spotted.
  J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn: {
    parts: { ears: 'pointed', marking: 'spots' }
  },

  // JUP: the Jupiter cat, in the teal and lime of its logo.
  JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN: {
    species: 'cat',
    palette: ['#37ced3', '#c7f284']
  },

  // JTO: the black and white of its logo, so a grey pet, with white cheek tufts.
  jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL: {
    parts: { ears: 'long', marking: 'tufts' }
  },

  // PYTH: Pyth purple, with its antennae.
  HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3: {
    palette: ['#7142cf', '#e6dafe'],
    parts: { ears: 'antennae', marking: 'none' }
  },

  // RAY: Raydium's blue, with the cyan end of its gradient on its ears.
  '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R': {
    palette: ['#4a6cfd', '#47afcc', '#8e2cf9'],
    parts: { ears: 'pointed', marking: 'none' },
    ears: '#47afcc'
  },

  // ORCA: an orca, black on top and white underneath, its fins as dark as its back.
  orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE: {
    species: 'fish',
    palette: ['#3a3a48', '#ffffff'],
    body: { dusk: 1.7 },
    marking: 'orca',
    fins: 'body'
  },

  // BONK: the orange shiba of its logo.
  DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: {
    species: 'dog',
    palette: ['#f19002', '#fdd003']
  },

  // WIF: the dog in its pink knitted hat.
  EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm: {
    species: 'dog',
    hat: 'knit'
  },

  // TRUMP: the plain pet in the logo's gold. No likeness of anyone, and soft floppy ears,
  // never anything that could read as horns.
  '6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN': {
    parts: { ears: 'floppy', marking: 'none' }
  },

  // FARTCOIN: its logo is black, which made a grey twin of JTO. A gassy green, spotted.
  '9BB6NFEcjBCtnNLFko2FqVQBq8HHM13kCyYcdQbgpump': {
    palette: ['#9aa63a'],
    parts: { ears: 'floppy', marking: 'spots' }
  },

  // PENGU and POPCAT: already their animals by name, pinned here by mint too.
  '2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv': { species: 'penguin' },
  '7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr': { species: 'cat' },

  // PUMP: the green and white pill, as a green pet with white ears and a white blaze.
  pumpCmXqMfrsAkQ5r49WcJnRayYRqmXz6ae8H7H9Dfn: {
    palette: ['#53d390', '#fefefe'],
    parts: { ears: 'round', marking: 'blaze' },
    ears: 'cream'
  }
}

const NOT_FAMOUS = {}

/**
 * What a well-known coin's pet looks like, by its mint. An empty object for any other coin.
 * @param {{ address?: string }} pet
 */
export const famousOf = (pet) => FAMOUS[pet?.address] ?? NOT_FAMOUS

export const FAMOUS_MINTS = Object.keys(FAMOUS)
