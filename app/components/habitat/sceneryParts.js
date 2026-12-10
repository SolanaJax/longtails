'use client'

import { useEffect, useRef, useState } from 'react'
import {
  BUTTERFLY,
  BUTTERFLY_TONES,
  FIREFLY,
  FIREFLY_LEGEND,
  LANDMARK_LEGEND
} from '@/app/components/habitat/sceneryArt'
import { PixelArt } from '@/app/components/world/PixelArt'

// Pieces the habitat's scenery shares: its motion, two-frame sprites, sprites placed on others,
// butterflies and fireflies, and a hook for a box's width.

const flutterOf = (name, points) => {
  const steps = points.map(([at, x, y]) => {
    return `${ at }% { transform: translate(calc(var(--px) * ${ x }), calc(var(--px) * ${ y })) }`
  })

  return `@keyframes ${ name } { ${ steps.join(' ') } }`
}

// Three butterfly paths, each a small loop in whole grid pixels.
const FLUTTERS = [
  ['sc-flutter-a', [[0, 0, 0], [15, 1, -1], [30, 3, -2], [45, 5, -1], [60, 6, -3], [75, 4, -4],
    [90, 2, -2], [100, 0, 0]]],
  ['sc-flutter-b', [[0, 0, 0], [12, -1, -2], [25, -3, -3], [40, -5, -2], [55, -4, 0], [70, -2, -1],
    [85, -1, -3], [100, 0, 0]]],
  ['sc-flutter-c', [[0, 0, 0], [20, 2, -3], [35, 4, -4], [50, 2, -5], [65, 0, -3], [80, -2, -2],
    [100, 0, 0]]]
]

const at = (x, y) => `translate(calc(var(--px) * ${ x }), calc(var(--px) * ${ y }))`

export const MOTION = `
.sc-night { display: none }
.sc-b { opacity: 0 }
.sc-a, .sc-b {
  animation-duration: var(--sc-time, 1.6s);
  animation-delay: var(--sc-delay, 0s);
  animation-timing-function: steps(1, end);
  animation-iteration-count: infinite;
}
.sc-a { animation-name: sc-a }
.sc-b { animation-name: sc-b }
@keyframes sc-a { 0% { opacity: 1 } 50% { opacity: 0 } }
@keyframes sc-b { 0% { opacity: 0 } 50% { opacity: 1 } }
.sc-bird { animation: sc-bird 52s steps(480, end) infinite }
@keyframes sc-bird {
  0% { transform: translateX(0) }
  30%, 100% { transform: translateX(var(--sc-fly)) }
}
${ FLUTTERS.map(([name, points]) => flutterOf(name, points)).join('\n') }
.sc-flutter-a { animation: sc-flutter-a 6s steps(1, end) infinite }
.sc-flutter-b { animation: sc-flutter-b 7.5s steps(1, end) infinite }
.sc-flutter-c { animation: sc-flutter-c 5.2s steps(1, end) infinite }
.sc-buzz { animation: sc-buzz 0.9s steps(1, end) infinite }
@keyframes sc-buzz {
  0% { transform: ${ at(0, 0) } }
  25% { transform: ${ at(1, -1) } }
  50% { transform: ${ at(2, 0) } }
  75% { transform: ${ at(1, 1) } }
}
.sc-crawl { animation-name: sc-crawl; animation-iteration-count: infinite }
@keyframes sc-crawl {
  0% { transform: translateX(0) }
  100% { transform: translateX(var(--sc-crawl)) }
}
.sc-smoke { opacity: 0; animation: sc-smoke 3.6s steps(1, end) infinite }
@keyframes sc-smoke {
  0% { opacity: 0.9; transform: ${ at(0, 0) } }
  20% { opacity: 0.8; transform: ${ at(0, -2) } }
  40% { opacity: 0.6; transform: ${ at(1, -4) } }
  60% { opacity: 0.4; transform: ${ at(1, -6) } }
  80% { opacity: 0.2; transform: ${ at(2, -8) } }
  100% { opacity: 0; transform: ${ at(2, -9) } }
}
.sc-glow { animation: sc-glow 5s steps(1, end) infinite }
@keyframes sc-glow {
  0%, 90%, 100% { opacity: 0; transform: ${ at(0, 0) } }
  15% { opacity: 1; transform: ${ at(0, -1) } }
  35% { opacity: 1; transform: ${ at(1, -2) } }
  55% { opacity: 1; transform: ${ at(2, -2) } }
  75% { opacity: 0.5; transform: ${ at(3, -1) } }
}
.sc-twinkle { animation: sc-twinkle 3.2s steps(1, end) infinite }
@keyframes sc-twinkle { 0% { opacity: 1 } 60% { opacity: 0.35 } }
.sc-shoot { opacity: 0; animation: sc-shoot 27s steps(1, end) infinite }
@keyframes sc-shoot {
  0% { opacity: 1; transform: ${ at(0, 0) } }
  0.4% { opacity: 1; transform: ${ at(-4, 4) } }
  0.8% { opacity: 1; transform: ${ at(-8, 8) } }
  1.2% { opacity: 0.6; transform: ${ at(-12, 12) } }
  1.6%, 100% { opacity: 0; transform: ${ at(-16, 16) } }
}
.sc-fish { opacity: 0; animation: sc-fish 11s steps(1, end) infinite }
@keyframes sc-fish {
  0%, 82% { opacity: 0; transform: ${ at(-6, 5) } }
  83% { opacity: 1; transform: ${ at(-6, 5) } }
  85% { opacity: 1; transform: ${ at(-4, 2) } }
  87% { opacity: 1; transform: ${ at(-2, 0) } }
  89% { opacity: 1; transform: ${ at(0, 0) } }
  91% { opacity: 1; transform: ${ at(2, 1) } }
  93% { opacity: 1; transform: ${ at(4, 4) } }
  94%, 100% { opacity: 0; transform: ${ at(4, 4) } }
}
.sc-splash { opacity: 0; animation: sc-splash 11s steps(1, end) infinite }
@keyframes sc-splash { 0%, 93% { opacity: 0 } 94%, 98% { opacity: 1 } 99%, 100% { opacity: 0 } }
.sc-jump { animation: sc-jump 1.1s steps(1, end) forwards }
@keyframes sc-jump {
  0% { transform: ${ at(-6, 5) } }
  12% { transform: ${ at(-4, 2) } }
  24% { transform: ${ at(-2, 0) } }
  36% { transform: ${ at(0, 0) } }
  48% { transform: ${ at(2, 1) } }
  60% { transform: ${ at(4, 4) }; opacity: 1 }
  66%, 100% { opacity: 0; transform: ${ at(4, 4) } }
}
.sc-jump-splash { animation: sc-jump-splash 1.1s steps(1, end) forwards }
@keyframes sc-jump-splash { 0%, 60% { opacity: 0 } 64%, 92% { opacity: 1 } 100% { opacity: 0 } }
@media (prefers-color-scheme: dark) {
  .sc-day { display: none }
  .sc-night { display: block }
  .sc-dim { filter: brightness(0.7) saturate(0.8) }
}
@media (prefers-reduced-motion: reduce) {
  .sc-a, .sc-b, .sc-bird, .sc-flutter-a, .sc-flutter-b, .sc-flutter-c, .sc-buzz, .sc-crawl,
  .sc-smoke, .sc-glow, .sc-twinkle, .sc-shoot, .sc-fish, .sc-splash, .sc-jump,
  .sc-jump-splash { animation: none }
}
`

export const SceneStyle = () => <style>{MOTION}</style>

export const sizeOf = (rows, px) => ({ width: rows[0].length * px, height: rows.length * px })

/**
 * Two frames that take turns every half of `time` seconds.
 * @param {{ frames: string[][], legend: Object, px: number, time: number, delay?: number,
 *   className?: string, style?: Object }} props
 */
export const Flip = ({ frames, legend, px, time, delay = 0, className = '', style }) => (
  <span
    className={`relative block ${ className }`}
    style={{
      ...sizeOf(frames[0], px),
      '--sc-time': `${ time }s`,
      '--sc-delay': `${ -delay }s`,
      ...style
    }}
  >
    <PixelArt rows={frames[0]} legend={legend} px={px} className='sc-a absolute left-0 top-0' />
    <PixelArt rows={frames[1]} legend={legend} px={px} className='sc-b absolute left-0 top-0' />
  </span>
)

/**
 * A piece of art placed on a bigger one, `at` in grid pixels.
 * @param {{ piece: { rows: string[], at: number[] }, legend: Object, px: number,
 *   className?: string, style?: Object }} props
 */
export const Piece = ({ piece, legend, px, className = '', style }) => (
  <PixelArt
    rows={piece.rows}
    legend={legend}
    px={px}
    className={`absolute ${ className }`}
    style={{ left: piece.at[0] * px, top: piece.at[1] * px, ...style }}
  />
)

export const Firefly = ({ px, style, delay }) => (
  <PixelArt
    rows={FIREFLY}
    legend={FIREFLY_LEGEND}
    px={px}
    className='sc-night sc-glow absolute'
    style={{ ...style, animationDelay: `-${ delay }s` }}
  />
)

const FLUTTER_CLASSES = ['sc-flutter-a', 'sc-flutter-b', 'sc-flutter-c']

/**
 * A butterfly by day, on one of three paths.
 * @param {{ tone: string, px: number, path?: number, style?: Object }} props
 */
export const Butterfly = ({ tone, px, path = 0, style }) => {
  const legend = { b: BUTTERFLY_TONES[tone], k: LANDMARK_LEGEND.k }
  const flutter = FLUTTER_CLASSES[path % FLUTTER_CLASSES.length]

  return (
    <span className={`sc-day absolute ${ flutter }`} style={style}>
      <Flip frames={BUTTERFLY} legend={legend} px={px} time={0.4} delay={path * 0.13} />
    </span>
  )
}

/**
 * The width of a box in screen pixels, kept up to date. 0 until it is on screen.
 * @returns {[{ current: Element|null }, number]}
 */
export const useWidthOf = () => {
  const box = useRef(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const node = box.current
    if (!node) return

    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    observer.observe(node)

    return () => observer.disconnect()
  }, [])

  return [box, width]
}
