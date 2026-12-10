import { lerp } from '@/app/components/pet/lib/colour'

export const round = (value) => Math.round(value * 10) / 10

// Trig and powers can differ in the last digit between the server and the browser. Rounding
// them right away keeps server HTML and hydration identical.
export const fixed = (value) => Math.round(value * 1000) / 1000

export const grow = (scale, power) => fixed(Math.pow(scale, power))

export const point = ({ x, y }) => `${ round(x) } ${ round(y) }`

const curveTo = (c1, c2, end) => `C ${ point(c1) } ${ point(c2) } ${ point(end) }`

const CIRCLE = 0.552

// The four corners of a body blob and the bezier handles between them, right side first.
const blobSegments = ({ cx, cy, rx, ry, top, bottom, sideY }) => {
  const sideAt = cy + sideY
  const topY = cy - ry
  const bottomY = cy + ry
  const upper = (sideAt - topY) * CIRCLE
  const lower = (bottomY - sideAt) * CIRCLE

  return {
    top: { x: cx, y: topY },
    right: { x: cx + rx, y: sideAt },
    bottom: { x: cx, y: bottomY },
    left: { x: cx - rx, y: sideAt },
    topRight: [{ x: cx + rx * top, y: topY }, { x: cx + rx, y: sideAt - upper }],
    rightBottom: [{ x: cx + rx, y: sideAt + lower }, { x: cx + rx * bottom, y: bottomY }],
    bottomLeft: [{ x: cx - rx * bottom, y: bottomY }, { x: cx - rx, y: sideAt + lower }],
    leftTop: [{ x: cx - rx, y: sideAt - upper }, { x: cx - rx * top, y: topY }]
  }
}

export const blobPath = (body) => {
  const s = blobSegments(body)

  return [
    `M ${ point(s.top) }`,
    curveTo(...s.topRight, s.right),
    curveTo(...s.rightBottom, s.bottom),
    curveTo(...s.bottomLeft, s.left),
    curveTo(...s.leftTop, s.top),
    'Z'
  ].join(' ')
}

// A ghost keeps its body shape, but the bottom turns into soft waves.
export const ghostPath = (body, waves = 3) => {
  const s = blobSegments(body)
  const width = body.rx * 1.9
  const startX = body.cx + width / 2
  const step = width / waves
  const baseY = s.bottom.y - 4

  const scallops = Array.from({ length: waves }, (_, index) => {
    const endX = startX - step * (index + 1)
    const midX = endX + step / 2

    return `Q ${ round(midX) } ${ round(baseY + 13) } ${ round(endX) } ${ round(baseY) }`
  })

  return [
    `M ${ point(s.top) }`,
    curveTo(...s.topRight, s.right),
    `Q ${ round(body.cx + body.rx) } ${ round(baseY - 4) } ${ round(startX) } ${ round(baseY) }`,
    ...scallops,
    `Q ${ round(body.cx - body.rx) } ${ round(baseY - 4) } ${ point(s.left) }`,
    curveTo(...s.leftTop, s.top),
    'Z'
  ].join(' ')
}

const bezierAt = (p0, p1, p2, p3, t) => {
  const u = 1 - t
  const a = u * u * u
  const b = 3 * u * u * t
  const c = 3 * u * t * t
  const d = t * t * t

  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y
  }
}

const sampleSegment = (from, [c1, c2], to) => Array.from(
  { length: 25 },
  (_, index) => bezierAt(from, c1, c2, to, index / 24)
)

const rightOutline = (body) => {
  const s = blobSegments(body)

  return [
    ...sampleSegment(s.top, s.topRight, s.right),
    ...sampleSegment(s.right, s.rightBottom, s.bottom)
  ]
}

const closestBy = (points, distance) => points.reduce((best, candidate) => (
  distance(candidate) < distance(best) ? candidate : best
))

// Half the body's width at a height, read off the outline.
export const halfWidthAt = (body, y) => {
  const edge = closestBy(rightOutline(body), (p) => Math.abs(p.y - y))

  return edge.x - body.cx
}

// Where the top of the head is at a horizontal offset from the centre.
export const topYAt = (body, offset) => {
  const s = blobSegments(body)
  const upper = sampleSegment(s.top, s.topRight, s.right)
  const edge = closestBy(upper, (p) => Math.abs(p.x - (body.cx + Math.abs(offset))))

  return edge.y
}

// Catmull-Rom through the points, as cubic curves. Assumes the pen is already at points[0].
export const smoothThrough = (points) => {
  const curveFrom = (current, index) => {
    const previous = points[index - 1] || current
    const next = points[index + 1]
    const after = points[index + 2] || next

    const c1 = {
      x: current.x + (next.x - previous.x) / 6,
      y: current.y + (next.y - previous.y) / 6
    }

    const c2 = {
      x: next.x - (after.x - current.x) / 6,
      y: next.y - (after.y - current.y) / 6
    }

    return curveTo(c1, c2, next)
  }

  return points.slice(0, -1).map(curveFrom).join(' ')
}

const ELBOW = 32
const TIP_ZONE = 40

// How sharply the tail bends at each distance from its base: an elbow that turns it upwards,
// a long gentle rise, then a curl at the tip that gets tighter the longer the tail is.
const curvatureOf = ({ length, elbowTurn, tipTurn }) => (distance) => {
  const bend = distance < ELBOW ? elbowTurn / ELBOW : 0.006
  const tipStart = length - TIP_ZONE
  const intoTip = Math.max(0, distance - tipStart) / TIP_ZONE
  const curl = intoTip * tipTurn * 2 / TIP_ZONE

  return bend - curl
}

// The tail's centre line. `turn` is 1 when it bends clockwise, -1 for the mirror image.
export const tailSpine = ({ x, y, heading, length, elbowTurn, tipTurn, turn = 1 }) => {
  const steps = Math.ceil(length / 3.5)
  const step = length / steps
  const curvature = curvatureOf({ length, elbowTurn, tipTurn })
  const points = [{ x, y, angle: heading }]

  let angle = heading
  let px = x
  let py = y

  for (let index = 1; index <= steps; index += 1) {
    angle += turn * curvature(index * step) * step
    px = fixed(px + Math.cos(angle) * step)
    py = fixed(py + Math.sin(angle) * step)
    points.push({ x: px, y: py, angle })
  }

  return points
}

const offsetPoint = (spinePoint, distance) => ({
  x: fixed(spinePoint.x - Math.sin(spinePoint.angle) * distance),
  y: fixed(spinePoint.y + Math.cos(spinePoint.angle) * distance)
})

export const tailWidthAt = (spine, index, baseWidth, tipWidth) => (
  lerp(baseWidth, tipWidth, index / (spine.length - 1))
)

// A tapered outline around the spine, with a round cap at the tip.
export const tailOutline = (spine, baseWidth, tipWidth) => {
  const halfAt = (index) => tailWidthAt(spine, index, baseWidth, tipWidth) / 2
  const left = spine.map((p, index) => offsetPoint(p, halfAt(index)))
  const right = spine.map((p, index) => offsetPoint(p, -halfAt(index))).reverse()
  const cap = round(tipWidth / 2)

  return [
    `M ${ point(left[0]) }`,
    smoothThrough(left),
    `A ${ cap } ${ cap } 0 0 0 ${ point(right[0]) }`,
    smoothThrough(right),
    'Z'
  ].join(' ')
}

export const tailBand = (spine, index, baseWidth, tipWidth) => {
  const half = tailWidthAt(spine, index, baseWidth, tipWidth) / 2

  return {
    from: offsetPoint(spine[index], half),
    to: offsetPoint(spine[index], -half)
  }
}

export const degrees = (radians) => radians * 180 / Math.PI

export const starPoints = (outer, inner, cx, cy, tips = 5) => {
  const corners = tips * 2

  return Array.from({ length: corners }, (_, index) => {
    const radius = index % 2 === 0 ? outer : inner
    const angle = (index * 360 / corners - 90) * Math.PI / 180

    return point({ x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius })
  }).join(' ')
}
