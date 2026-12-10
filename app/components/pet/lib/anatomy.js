import { blobPath, grow, halfWidthAt, topYAt } from '@/app/components/pet/lib/geometry'

// Every part of the pet is placed from these anchors, so props never need to know the shape.

export const VIEW = 200
export const GROUND = 186
export const CENTRE_X = 112
const WEIGHT_HEIGHT = 26

const bodyOf = ({ genome, stageLook, moodLook, thin, ground }) => {
  const { shape } = genome
  const scale = stageLook.scale
  const squash = moodLook.squash
  const thinning = thin ? 0.74 : 1
  const rx = shape.rx * scale * thinning * (2 - squash)
  const ry = shape.ry * scale * squash
  const bottom = ground - 3 * scale

  return {
    cx: CENTRE_X,
    cy: bottom - ry,
    rx,
    ry,
    top: shape.top,
    bottom: shape.bottom,
    sideY: shape.sideY * scale
  }
}

const shoulderOf = (body, side, y) => ({
  x: body.cx + side * (halfWidthAt(body, y) - 3),
  y
})

export const anatomyOf = ({ genome, stageLook, moodLook, conditions, size, lift = 0 }) => {
  const stuck = conditions.includes('stuck')
  const thin = conditions.includes('thin')
  const ground = (stuck ? GROUND - WEIGHT_HEIGHT : GROUND) - lift
  const body = bodyOf({ genome, stageLook, moodLook, thin, ground })
  const scale = stageLook.scale
  const limb = grow(scale, 0.7)
  const headTop = body.cy - body.ry
  const bodyBottom = body.cy + body.ry
  const eyeY = body.cy - body.ry * 0.2
  const collarY = body.cy + body.ry * 0.42
  const shoulderY = body.cy + body.ry * 0.16
  const earOffset = body.rx * 0.52

  // Small pets get a slightly bigger face, so the mood still reads in a list row.
  const face = size < 100 ? 1.14 : 1

  return {
    body,
    bodyPath: blobPath(body),
    ground,
    floor: GROUND,
    scale,
    stroke: size < 100 ? 4.4 : 3.2,
    face,
    headTop,
    bodyBottom,
    eyeY,
    eyeGap: body.rx * genome.eyeGap * (stageLook.eyes > 1 ? 1.06 : 1),
    eyeR: 13.5 * grow(scale, 0.55) * genome.eyeSize * stageLook.eyes * face,
    mouthY: body.cy + body.ry * 0.17,
    collarY,
    collarHalf: halfWidthAt(body, collarY),
    tagR: 10.5 * limb,
    shoulders: {
      left: shoulderOf(body, -1, shoulderY),
      right: shoulderOf(body, 1, shoulderY)
    },
    armLength: 19 * limb,
    armWidth: 12.5 * limb,
    ears: {
      left: { x: body.cx - earOffset, y: topYAt(body, earOffset) + 5 * scale },
      right: { x: body.cx + earOffset, y: topYAt(body, earOffset) + 5 * scale },
      top: { x: body.cx, y: headTop + 4 * scale }
    },
    earScale: stageLook.ears * scale,
    feet: [-1, 1].map((side) => ({ x: body.cx + side * body.rx * 0.42, y: bodyBottom - 1 })),
    footRx: 11 * limb,
    footRy: 7 * limb,
    tailBase: { x: body.cx - body.rx * 0.55, y: bodyBottom - 12 * scale }
  }
}
