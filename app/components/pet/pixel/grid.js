// The pixel grid every part of the pet is drawn on. A cell is [x, y, tone]: one grid pixel and
// the name of its colour. Parts are lists of cells; a later cell covers an earlier one.

const keyOf = (x, y) => `${ x },${ y }`

const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1]]

/**
 * Pixel art written as text: one string per row, one character per pixel. The legend names the
 * tone of each character; any character not in it (like '.') is left empty.
 * @param {string[]} rows
 * @param {Object<string, string>} legend
 * @param {number} [left]
 * @param {number} [top]
 */
export const artOf = (rows, legend, left = 0, top = 0) => rows.flatMap((row, y) => {
  return [...row].flatMap((char, x) => {
    return legend[char]
      ? [[left + x, top + y, legend[char]]]
      : []
  })
})

export const shifted = (cells, dx, dy) => cells.map(([x, y, tone]) => [x + dx, y + dy, tone])

export const toned = (cells, tone) => cells.map(([x, y]) => [x, y, tone])

// The mirror image across a column: the left ear becomes the right ear.
export const flipped = (cells, middle) => cells.map(([x, y, tone]) => [2 * middle - x, y, tone])

export const withMirror = (cells, middle) => [...cells, ...flipped(cells, middle)]

export const widthOf = (rows) => Math.max(...rows.map((row) => row.length))

// One cell per spot, the last one painted wins.
export const flatten = (cells) => {
  const spots = new Map(cells.map((cell) => [keyOf(cell[0], cell[1]), cell]))

  return [...spots.values()]
}

export const spotsOf = (cells) => new Set(cells.map(([x, y]) => keyOf(x, y)))

export const has = (spots, x, y) => spots.has(keyOf(x, y))

// The empty cells touching a shape on a side, for its one pixel outline.
export const ringOf = (cells, tone) => {
  const spots = spotsOf(cells)
  const ring = new Map()

  cells.forEach(([x, y]) => {
    NEIGHBOURS.forEach(([dx, dy]) => {
      const nx = x + dx
      const ny = y + dy

      if (!has(spots, nx, ny)) ring.set(keyOf(nx, ny), [nx, ny, tone])
    })
  })

  return [...ring.values()]
}

// A shape with its outline around it, for a part drawn in front of another one.
export const outlined = (cells, tone = 'line') => [...ringOf(cells, tone), ...cells]

const byRow = (a, b) => a[1] - b[1] || a[0] - b[0]

// Neighbouring cells in a row become one run: [x, y, width].
const runsOf = (cells) => {
  const sorted = [...cells].sort(byRow)

  return sorted.reduce((runs, [x, y]) => {
    const last = runs.at(-1)
    const continues = last && last[1] === y && last[0] + last[2] === x

    if (continues) last[2] += 1
    else runs.push([x, y, 1])

    return runs
  }, [])
}

const runPath = ([x, y, width]) => `M${ x } ${ y }h${ width }v1h-${ width }z`

/**
 * One path per colour, so a whole part costs a handful of nodes however many pixels it has.
 * @param {Array} cells
 * @param {(tone: string) => string|null} colourOf
 * @returns {{ fill: string, d: string }[]}
 */
export const pathsOf = (cells, colourOf) => {
  const groups = new Map()

  flatten(cells).forEach((cell) => {
    const fill = colourOf(cell[2])
    if (!fill) return

    const group = groups.get(fill) ?? []

    group.push(cell)
    groups.set(fill, group)
  })

  return [...groups.entries()].map(([fill, group]) => ({
    fill,
    d: runsOf(group).map(runPath).join('')
  }))
}

// The cells of a shape between two rows, top included, bottom not.
export const rowsBetween = (cells, top, bottom) => {
  const isBetween = ([, y]) => y >= top && y < bottom

  return cells.filter(isBetween)
}

export const boundsOf = (cells) => {
  const xs = cells.map(([x]) => x)
  const ys = cells.map(([, y]) => y)

  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys)
  }
}
