// Where the chart's small words go so they never cover a buy: the "x5" over the last day's
// dot and the You and Plan labels at the end of their lines. Boxes are in chart pixels:
// { left, right, top, bottom }.

const MARK_ROOM = 9

// The "x5": its letters' height and the width of one letter, for 13px black text.
const COUNT_HEIGHT = 12
const COUNT_LETTER = 8.5

// How far the count sits from its dot's middle.
const COUNT_GAP = 11

// A label's height, the width of one letter at 11px black, and its padding and border.
export const LABEL_HEIGHT = 20
const LABEL_LETTER = 7
const LABEL_FRAME = 18

// How far a label steps left each try, looking for a place clear of every mark.
const LABEL_STEP = 6

export const isOverlap = (a, b) => {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
}

const hitsOf = (box, blocks) => blocks.filter((block) => isOverlap(box, block)).length

// The first of `tries` with the lowest score: the nearest place that covers the least.
const leastOf = (tries, scoreOf) => tries.reduce((best, item) => {
  return scoreOf(item) < scoreOf(best) ? item : best
})

/**
 * The box a dot or diamond covers, with a little room around it.
 * @param {{ cx: number, cy: number }} mark
 */
export const markBoxOf = ({ cx, cy }) => ({
  left: cx - MARK_ROOM,
  right: cx + MARK_ROOM,
  top: cy - MARK_ROOM,
  bottom: cy + MARK_ROOM
})

// Text drawn with textAnchor end: `x` is its right edge, `y` its baseline.
const countBoxOf = ({ x, y, width }) => ({
  left: x - width,
  right: x,
  top: y - COUNT_HEIGHT,
  bottom: y
})

/**
 * Where the "x5" over a dot goes: over it to the left, as it always was, unless that covers
 * another mark. Then over it, centred, under it, or to its left, whichever is first clear and
 * inside the chart. With no clear place, the one inside that covers the fewest marks.
 * @param {{ cx: number, cy: number, text: string, blocks: Object[], bounds: Object }} count
 *   `blocks` are the other marks' boxes, `bounds` the chart's box
 * @returns {{ x: number, y: number, box: Object }} `x` and `y` for text anchored at its end
 */
export const countPlaceOf = ({ cx, cy, text, blocks, bounds }) => {
  const width = text.length * COUNT_LETTER
  const above = cy - COUNT_GAP - 2
  const below = cy + COUNT_GAP + COUNT_HEIGHT

  const places = [
    { x: cx, y: above },
    { x: cx + width / 2, y: above },
    { x: cx, y: below },
    { x: cx + width / 2, y: below },
    { x: cx - COUNT_GAP, y: cy + COUNT_HEIGHT / 2 }
  ].map((place) => ({ ...place, box: countBoxOf({ ...place, width }) }))

  const isInside = ({ box }) => {
    return box.left >= bounds.left && box.right <= bounds.right
      && box.top >= bounds.top && box.bottom <= bounds.bottom
  }

  const inside = places.filter(isInside)

  return inside.length > 0 ? leastOf(inside, (place) => hitsOf(place.box, blocks)) : places[0]
}

/**
 * The box a label covers, `right` pixels from the chart's right edge.
 * @param {{ top: number, text: string, width: number, right: number }} label
 */
export const labelBoxOf = ({ top, text, width, right }) => ({
  left: width - right - (text.length * LABEL_LETTER + LABEL_FRAME),
  right: width - right,
  top,
  bottom: top + LABEL_HEIGHT
})

// A label covering a count hides how many meals a day had, so that counts as many marks.
const COUNT_WEIGHT = 100

/**
 * How far from the chart's right edge a label goes: at the end of its line unless that covers a
 * mark, then stepped left until it is clear, but never past the chart's left side. With no clear
 * place, the nearest that covers the fewest, and a count before any mark.
 * @param {{ top: number, text: string, width: number, right: number, left: number,
 *   blocks: Object[], counts?: Object[] }} label `top` of the label, `text` it shows, the
 *   chart's `width`, its padding on the `right` and `left`, the boxes it should not cover and
 *   the counts' boxes it must not
 * @returns {number} CSS right
 */
export const labelRightOf = ({ top, text, width, right, left, blocks, counts = [] }) => {
  const labelWidth = text.length * LABEL_LETTER + LABEL_FRAME
  const boxAt = (from) => labelBoxOf({ top, text, width, right: from })

  const steps = Math.floor((width - left - right - labelWidth) / LABEL_STEP)
  const tries = Array.from({ length: Math.max(0, steps) + 1 }, (_, step) => {
    return right + step * LABEL_STEP
  })

  const scoreOf = (from) => {
    return hitsOf(boxAt(from), counts) * COUNT_WEIGHT + hitsOf(boxAt(from), blocks)
  }

  return leastOf(tries, scoreOf)
}
