'use client'

import { useEffect, useState } from 'react'
import {
  BARN_LIGHT,
  BARN_ROWS,
  BIRD,
  BIRD_LEGEND,
  CHIMNEY,
  FAR_CLOUD,
  FAR_CLOUD_LEGEND,
  FAR_HAY,
  FAR_HEIGHT,
  FAR_HILLS,
  FENCE,
  FENCE_LEGEND,
  FISH,
  FISH_LEGEND,
  GROVE,
  GROVE_LEGEND,
  HILLS_LEGEND,
  LANDMARK_LEGEND,
  LILY,
  NEAR_HILLS,
  POND,
  POND_LEGEND,
  POND_THINGS_LEGEND,
  REEDS,
  RIPPLES,
  SAILS,
  SCARECROW,
  SHOOTING_STAR,
  SMOKE,
  SMOKE_LEGEND,
  SPLASH,
  STAR,
  STAR_DOT,
  STAR_LEGEND,
  TREE_HEIGHT,
  TREE_LEGEND,
  TREE_LINE,
  WINDMILL_LIGHTS,
  WINDMILL_ROWS
} from '@/app/components/habitat/sceneryArt'
import { rowLeftOf } from '@/app/components/habitat/sceneryLayout'
import {
  Butterfly,
  Firefly,
  Flip,
  Piece,
  SceneStyle,
  sizeOf,
  useWidthOf
} from '@/app/components/habitat/sceneryParts'
import { PixelArt, PixelPattern } from '@/app/components/world/PixelArt'
import { SUN_SKIES } from '@/app/components/world/sprites'

// The far scenery behind the field and the pond in it. Far hills in two tones, a tree line and
// the wallet's landmark (a barn or a windmill) with a fence; a wide sky gets both landmarks, hay
// bales, a scarecrow and a grove. Birds fly over now and then, the barn's chimney smokes, the
// windmill turns (a tap spins it fast), stars twinkle and one falls at night, and a fish jumps in
// the pond (a tap makes it jump). The taps are only for fun: no words, nothing saved, and the
// pieces they sit on are clear of the pets, the jar and the sun.

// Screen pixels left of this are the weather frog's jar and its number chip.
export const jarClearOf = (px) => px * 3 + 72

// Grid pixels from the sky's right edge to past the sun.
const SUN_CLEAR = 22

// The sky needs this many grid pixels for the landmarks to stand clear of the jar and the sun.
const LANDMARK_SKY = 20

// How far birds fly, in grid pixels: wider than any screen.
const FLY_STEPS = 480

// How long a tap spins the windmill or how long a tapped fish is out of the water, in ms.
const SPIN_MS = 2000
const JUMP_MS = 1200

const useBriefly = (ms) => {
  const [on, setOn] = useState(0)

  useEffect(() => {
    if (!on) return

    const timer = setTimeout(() => setOn(0), ms)

    return () => clearTimeout(timer)
  }, [on, ms])

  return [on, () => setOn(Date.now())]
}

const Band = ({ rows, legend, px, bottom = 0 }) => (
  <PixelPattern
    rows={rows}
    legend={legend}
    px={px}
    className='absolute inset-x-0 w-full'
    style={{ bottom, height: rows.length * px }}
  />
)

const Stars = ({ scene, px, rows }) => {
  const room = Math.max(2, rows - FAR_HEIGHT - 4)
  const clear = jarClearOf(px)
  const span = `(100% - ${ clear + (SUN_CLEAR + 3) * px }px)`
  const [first] = scene.stars

  // One star in three is a bright cross, the rest are single pixels. Now and then one falls.
  return (
    <>
      {scene.stars.map((star, index) => (
        <PixelArt
          key={index}
          rows={index % 3 === 0 ? STAR : STAR_DOT}
          legend={STAR_LEGEND}
          px={px}
          className='sc-night sc-twinkle absolute'
          style={{
            left: `calc(${ clear }px + ${ star.x } * ${ span })`,
            top: px * (1 + Math.round(star.y * room)),
            animationDelay: `-${ index * 0.7 }s`
          }}
        />
      ))}
      <PixelArt
        rows={SHOOTING_STAR}
        legend={STAR_LEGEND}
        px={px}
        className='sc-night sc-shoot absolute'
        style={{
          left: `calc(${ clear + px * 20 }px + ${ first.x } * ${ span })`,
          top: px,
          animationDelay: `${ scene.birdDelay + 6 }s`
        }}
      />
    </>
  )
}

// Three birds in a loose V.
const FLOCK = [[0, 0, 0], [-7, 2, 0.15], [-13, -1, 0.3]]

const Flock = ({ scene, px }) => (
  <span
    className='sc-bird absolute block'
    style={{
      left: -px * 8,
      top: px * scene.birdRow,
      animationDelay: `${ scene.birdDelay }s`,
      '--sc-fly': `${ px * FLY_STEPS }px`
    }}
  >
    {FLOCK.map(([x, y, delay]) => (
      <span key={x} className='absolute' style={{ left: x * px, top: y * px }}>
        <Flip frames={BIRD} legend={BIRD_LEGEND} px={px} time={0.5} delay={delay} />
      </span>
    ))}
  </span>
)

const FarClouds = ({ px }) => [0, 1].map((index) => (
  <span
    key={index}
    className='animate-pixel-drift absolute block'
    style={{
      left: -px * 12,
      top: px * (4 + index * 5),
      animationDuration: `${ 160 + index * 70 }s`,
      animationDelay: `-${ 50 + index * 90 }s`,
      '--drift': `${ px * FLY_STEPS }px`
    }}
  >
    <PixelArt rows={FAR_CLOUD} legend={FAR_CLOUD_LEGEND} px={px} />
  </span>
))

const LIGHT_LEGEND = { y: LANDMARK_LEGEND.y }

const Smoke = ({ px }) => [0, 1.2, 2.4].map((delay) => (
  <PixelArt
    key={delay}
    rows={SMOKE}
    legend={SMOKE_LEGEND}
    px={px}
    className='sc-smoke absolute'
    style={{ left: CHIMNEY[0] * px, top: (CHIMNEY[1] - 2) * px, animationDelay: `-${ delay }s` }}
  />
))

const Barn = ({ px }) => (
  <span className='relative block' style={sizeOf(BARN_ROWS, px)}>
    <PixelArt rows={BARN_ROWS} legend={LANDMARK_LEGEND} px={px} className='sc-dim absolute' />
    <Piece piece={BARN_LIGHT} legend={LIGHT_LEGEND} px={px} className='sc-night' />
    <Smoke px={px} />
  </span>
)

// A tap spins the sails fast for a moment. With reduced motion it only shows the other frame.
const Windmill = ({ px }) => {
  const [spinning, spin] = useBriefly(SPIN_MS)
  const frames = spinning ? [SAILS[1], SAILS[0]] : SAILS

  return (
    <span
      aria-hidden='true'
      className='pointer-events-auto relative block cursor-pointer'
      style={sizeOf(WINDMILL_ROWS, px)}
      onPointerDown={spin}
    >
      <PixelArt rows={WINDMILL_ROWS} legend={LANDMARK_LEGEND} px={px} className='sc-dim absolute' />
      <span className='sc-dim absolute left-0 top-0'>
        <Flip frames={frames} legend={LANDMARK_LEGEND} px={px} time={spinning ? 0.16 : 1.2} />
      </span>
      {WINDMILL_LIGHTS.map((light) => (
        <Piece
          key={light.at.join()}
          piece={light}
          legend={LIGHT_LEGEND}
          px={px}
          className='sc-night'
        />
      ))}
    </span>
  )
}

const LANDMARKS = {
  barn: { rows: BARN_ROWS },
  windmill: { rows: WINDMILL_ROWS }
}

const otherOf = (landmark) => (landmark === 'barn' ? 'windmill' : 'barn')

const FENCE_WIDTH = 16

const Fence = ({ px }) => (
  <PixelPattern
    rows={FENCE}
    legend={FENCE_LEGEND}
    px={px}
    className='block'
    style={{ width: FENCE_WIDTH * px, height: FENCE.length * px }}
  />
)

const Still = ({ rows, legend, px }) => (
  <PixelArt rows={rows} legend={legend} px={px} className='sc-dim block' />
)

// The row of pieces on the hills, left to right, with the gap before each, in grid pixels.
const piecesOf = (scene, wide) => {
  const first = scene.landmark
  const second = otherOf(first)

  return wide
    ? [
        { key: first, width: LANDMARKS[first].rows[0].length, gap: 0 },
        { key: 'hay', width: FAR_HAY[0].length, gap: 3 },
        { key: 'hay-2', width: FAR_HAY[0].length, gap: 1 },
        { key: 'scarecrow', width: SCARECROW[0].length, gap: 5 },
        { key: second, width: LANDMARKS[second].rows[0].length, gap: 9 }
      ]
    : [
        { key: first, width: LANDMARKS[first].rows[0].length, gap: 0 },
        { key: 'fence', width: FENCE_WIDTH, gap: 1 }
      ]
}

const Hay = ({ px }) => <Still rows={FAR_HAY} legend={LANDMARK_LEGEND} px={px} />

const Scarecrow = ({ px }) => <Still rows={SCARECROW} legend={LANDMARK_LEGEND} px={px} />

const PIECES = {
  barn: Barn,
  windmill: Windmill,
  fence: Fence,
  hay: Hay,
  'hay-2': Hay,
  scarecrow: Scarecrow
}

const nodeOf = (key, px) => {
  const Art = PIECES[key]

  return <Art px={px} />
}

/**
 * Where the row of landmarks starts, and the middle of its first landmark, in screen pixels
 * across a sky `width` wide: clear of the jar on the left and the sun on the right.
 * @param {{ scene: Object, px: number, wide: boolean, width: number }} options
 */
export const landmarkPlaceOf = ({ scene, px, wide, width }) => {
  const pieces = piecesOf(scene, wide)
  const row = pieces.reduce((sum, piece) => sum + (piece.width + piece.gap) * px, 0)
  const first = pieces[0].width * px
  const left = Math.max(jarClearOf(px), rowLeftOf({
    width,
    share: scene.landmarkAt,
    first,
    row,
    right: SUN_CLEAR * px
  }))

  return { left, middle: left + first / 2 }
}

const LandmarkRow = ({ scene, px, wide, width }) => {
  const pieces = piecesOf(scene, wide)
  const { left } = landmarkPlaceOf({ scene, px, wide, width })

  return (
    <>
      <Grove scene={scene} px={px} wide={wide} width={width} before={left} />
      <span className='absolute flex items-end' style={{ left, bottom: px * 2 }}>
        {pieces.map((piece) => (
          <span key={piece.key} className='block' style={{ marginLeft: piece.gap * px }}>
            {nodeOf(piece.key, px)}
          </span>
        ))}
      </span>
    </>
  )
}

// A grove on the wide sky, left of the landmarks when there is room.
const Grove = ({ scene, px, wide, width, before }) => {
  const { width: groveWidth } = sizeOf(GROVE, px)
  const left = Math.max(jarClearOf(px), Math.round(scene.groveAt * width - groveWidth / 2))
  if (!wide || left + groveWidth > before - px * 3) return null

  return (
    <PixelArt
      rows={GROVE}
      legend={GROVE_LEGEND}
      px={px}
      className='absolute'
      style={{ left, bottom: px }}
    />
  )
}

/**
 * The far scenery behind the field. It fills the sky room it sits in.
 * @param {{ scene: Object, kind: string, px: number, rows: number, wide?: boolean }} props
 *   scene from sceneOf, kind the sky's kind, rows the sky room's height in grid pixels, wide a
 *   desktop's sky, which gets both landmarks and their company
 */
export const BackScenery = ({ scene, kind, px, rows, wide = false }) => {
  const [box, width] = useWidthOf()
  const roomy = rows >= LANDMARK_SKY

  return (
    <div
      ref={box}
      aria-hidden='true'
      className='pointer-events-none absolute inset-0 overflow-hidden'
      style={{ '--haze': `var(--sky-${ kind }-bottom)` }}
    >
      <SceneStyle />
      {SUN_SKIES.includes(kind) && <Stars scene={scene} px={px} rows={rows} />}
      {SUN_SKIES.includes(kind) && <FarClouds px={px} />}
      <Flock scene={scene} px={px} />
      <Band rows={FAR_HILLS} legend={HILLS_LEGEND} px={px} bottom={roomy ? 0 : -px * 6} />
      <Band rows={NEAR_HILLS} legend={HILLS_LEGEND} px={px} bottom={roomy ? 0 : -px * 4} />
      <Band rows={TREE_LINE} legend={TREE_LEGEND} px={px} bottom={roomy ? 0 : -px * 2} />
      {roomy && width > 0 && <LandmarkRow scene={scene} px={px} wide={wide} width={width} />}
      <Firefly px={px} delay={1.3} style={{ left: '22%', bottom: px * TREE_HEIGHT }} />
      <Firefly px={px} delay={3.1} style={{ left: '71%', bottom: px * (TREE_HEIGHT - 2) }} />
    </div>
  )
}

// The fish at the top of its jump; its motion starts and ends in the water. The splash is where
// it lands.
const FISH_AT = { rows: FISH, at: [12, -4] }
const SPLASH_AT = { rows: SPLASH, at: [13, 1] }

const Jump = ({ px }) => (
  <>
    <Piece piece={FISH_AT} legend={FISH_LEGEND} px={px} className='sc-jump' />
    <Piece piece={SPLASH_AT} legend={FISH_LEGEND} px={px} className='sc-jump-splash' />
  </>
)

/**
 * The pond in the free cells at the end of the last row of pets, with a lily pad, reeds, a
 * ripple, a fish that jumps now and then (and when the pond is tapped), a butterfly by day and a
 * firefly at night. For ThingField's `filler`.
 * @param {{ free: number, scene: Object, px: number }} props free: how many cells it spans
 */
export const PondCell = ({ free, scene, px }) => {
  const [jumping, jump] = useBriefly(JUMP_MS)
  const { width, height } = sizeOf(POND, px)
  const reedsSide = scene.reedsLeft ? { left: -px * 3 } : { right: -px * 3 }
  const delay = { animationDelay: `${ scene.fishDelay }s` }

  return (
    <li
      aria-hidden='true'
      data-pond=''
      className='pointer-events-none flex items-end justify-center pb-12 sm:pb-9'
      style={{ gridColumn: `span ${ free }` }}
    >
      <span
        className='pointer-events-auto relative block cursor-pointer'
        style={{ width, height }}
        onPointerDown={jump}
      >
        <PixelArt rows={POND} legend={POND_LEGEND} px={px} className='absolute left-0 top-0' />
        <Piece piece={RIPPLES[0]} legend={POND_LEGEND} px={px} className='sc-a' />
        <Piece piece={RIPPLES[1]} legend={POND_LEGEND} px={px} className='sc-b' />
        {scene.lily && (
          <Piece piece={LILY} legend={POND_THINGS_LEGEND} px={px} className='sc-dim' />
        )}
        <PixelArt
          rows={REEDS}
          legend={POND_THINGS_LEGEND}
          px={px}
          className='sc-dim absolute'
          style={{ ...reedsSide, bottom: px * 2 }}
        />
        {jumping
          ? <Jump key={jumping} px={px} />
          : (
            <>
              <Piece
                piece={FISH_AT}
                legend={FISH_LEGEND}
                px={px}
                className='sc-fish'
                style={delay}
              />
              <Piece
                piece={SPLASH_AT}
                legend={FISH_LEGEND}
                px={px}
                className='sc-splash'
                style={delay}
              />
            </>
            )}
        <Butterfly
          tone={scene.butterflies[2]}
          px={px}
          path={2}
          style={{ left: px * 4, top: -px * 9 }}
        />
        <Firefly px={px} delay={1.8} style={{ left: px * 14, top: -px * 6 }} />
      </span>
    </li>
  )
}
