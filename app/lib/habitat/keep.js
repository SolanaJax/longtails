// A pet's colours and logo picture come from its logo, and its kind (dog, frog, hat...) from
// token info. They can arrive one poll late. Once a pet has them, a later answer without them
// keeps the old ones, so pets never flip back to the plain look.

const hasKind = (kind) => Boolean(kind?.species) || (kind?.items ?? []).length > 0

const keptLook = (state, previous) => {
  const palette = state.palette || !previous.palette
    ? state.palette
    : previous.palette

  const logoPixels = state.logoPixels || !previous.logoPixels
    ? state.logoPixels
    : previous.logoPixels

  const kind = hasKind(state.kind) || !hasKind(previous.kind)
    ? state.kind
    : previous.kind

  return { palette, logoPixels, kind }
}

const paletteKept = (previousByAddress) => (card) => {
  const previous = previousByAddress.get(card.state.address)?.state
  if (!previous) return card

  const { palette, logoPixels, kind } = keptLook(card.state, previous)
  const samePalette = palette === card.state.palette
  const same = samePalette && logoPixels === card.state.logoPixels && kind === card.state.kind
  if (same) return card

  return { ...card, state: { ...card.state, palette, logoPixels, kind } }
}

const cardsByAddress = (habitat) => {
  const cards = [...(habitat?.pets ?? []), ...(habitat?.ghosts ?? [])]

  return new Map(cards.map((card) => [card.state.address, card]))
}

export const keepPalettes = (previous, next) => {
  if (!previous) return next

  const keep = paletteKept(cardsByAddress(previous))

  return {
    ...next,
    pets: next.pets.map(keep),
    ghosts: next.ghosts.map(keep)
  }
}

export const keepCardPalette = (previous, next) => {
  if (!previous) return next

  const previousByAddress = new Map([[previous.state.address, previous]])
  const keep = paletteKept(previousByAddress)

  return keep(next)
}
