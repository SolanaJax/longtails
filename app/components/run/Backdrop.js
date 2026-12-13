import { memo } from 'react'
import { Rain } from '@/app/components/habitat/Sky'
import { RAIN_SKIES } from '@/app/components/world/sprites'
import '@/app/components/run/trail.css'

const GROVE = 596
const FENCE = 312

// Reflect the second valley so the distant ridgeline joins at either end of the loop.
export const panTrail = (scene, tile, width, distance, rise) => {
  const move = (layer, loop, speed, offset = 0) => {
    const x = Math.round(((distance * speed + offset) % loop + loop) % loop)
    const y = Math.round(Math.min(16, Math.max(-20, rise * speed)))

    layer.style.transform = `translate3d(-${ x }px, ${ y }px, 0)`
  }

  move(scene.children[0], tile * 2, 0.09, (tile - width) * 0.74)
  move(scene.children[1], GROVE, 0.29)
  move(scene.children[2], FENCE, 0.58)
}

const Trees = () => (
  <span style={{ width: GROVE }}>
    <i className='trail-pines' />
    <i className='trail-apple' />
    <i className='trail-pines' />
  </span>
)

const BackdropView = ({ kind, px, scene, line, tile, width }) => (
  <div
    ref={scene}
    aria-hidden='true'
    className='trail'
    data-sky={kind}
    style={{ height: line, '--cell': `${ px }px` }}
  >
    <div className='trail-valley' style={{ width: tile * 3 }}>
      <span />
      <span />
      <span />
    </div>
    <div className='trail-trees' style={{ width: width + GROVE }}>
      {Array.from({ length: Math.ceil(width / GROVE) + 1 }, (_, i) => <Trees key={i} />)}
    </div>
    <div className='trail-rail' style={{ width: width + FENCE }} />
    {RAIN_SKIES.includes(kind) && <Rain px={px} />}
  </div>
)

export const Backdrop = memo(BackdropView)
