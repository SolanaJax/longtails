import { CLUSTERS, CLUSTER_LEGEND } from '@/app/components/habitat/sceneryArt'
import { Butterfly, Firefly, SceneStyle } from '@/app/components/habitat/sceneryParts'
import { moodOf } from '@/app/components/mood/WeatherFrog'
import { jarOf } from '@/app/components/sheet/playWords'
import { PixelArt } from '@/app/components/world/PixelArt'
import { RAIN_SKIES } from '@/app/components/world/sprites'
import { play } from '@/app/lib/sound'
import { Rain } from '@/app/components/habitat/Sky'
import '@/app/components/habitat/ranch.css'

const TONES = ['white', 'pink', 'gold']

const Verge = ({ x, y, kind, px, index }) => (
  <li
    aria-hidden='true'
    className='ranch-verge'
    style={{ left: x, top: y, zIndex: y }}
  >
    <PixelArt rows={CLUSTERS[kind]} legend={CLUSTER_LEGEND} px={px} />
    <Butterfly px={2} style={{ bottom: '90%' }} path={index} tone={TONES[index % 3]} />
    <Firefly px={2} style={{ bottom: '130%' }} delay={index * 1.3} />
  </li>
)

const PROPS = ['haybale', 'bush', 'flowerbed', 'stump', 'pine', 'rocks']

const Scenery = ({ stop, width, index }) => {
  const { action, x, y } = stop
  if (action !== 'shade' && action !== 'hay') return null

  const small = width < 600
  const offset = small ? 38 : 62
  const side = x < width / 2 ? -1 : 1
  const foot = y - 7
  const place = action === 'shade' && index % 2 ? 'pine' : action

  return (
    <li
      aria-hidden='true'
      className='farm-prop'
      data-place={place}
      style={{ left: x + side * offset, top: foot, zIndex: foot - 58 }}
    />
  )
}

export const Verges = ({ width, height, homes, stops = [] }) => {
  const small = width < 600
  const px = small ? 2 : 3
  const count = Math.max(2, Math.floor(height / (small ? 118 : 113)))

  const flowers = Array.from({ length: count }, (_, index) => {
    const at = index % 2 ? 0.88 : 0.12
    const x = Math.round(width * at)
    const y = Math.round((index + 0.86) * height / count)
    const touches = (home) => Math.abs(home.x - x) < home.size / 2 && Math.abs(home.y - y) < 70
    const place = homes.some(touches) ? Math.round(width * (index % 2 ? 0.96 : 0.04)) : x

    return (
      <Verge
        key={index}
        kind={PROPS[index % PROPS.length]}
        px={px}
        index={index}
        x={place}
        y={y}
      />
    )
  })

  return (
    <>
      {flowers}
      {stops.map((stop, i) => <Scenery key={i} stop={stop} width={width} index={i} />)}
    </>
  )
}

export const Meadow = () => <li aria-hidden='true' className='ranch-grass' />

const GLASS = {
  k: '#292239', w: '#ffffff', c: '#b7f4ed', a: '#58a8b7',
  r: '#ee5641', g: '#ffd767', o: '#e18734', b: '#9e5338'
}

export const FarmJar = ({ game, px, onOpen }) => {
  const { state, text } = jarOf(game)
  const full = state !== 'open'
  const treats = full ? 3 : game.goals?.done ?? 0
  const rows = [
    full ? '....kkkkkkk....' : '...............',
    full ? '...krrgrrrrk...' : '...............',
    '...kkkkkkkkk...',
    '...kwcccccak...',
    '....kaaaak.....',
    '...kwccccak....',
    '..kwccccccak...',
    '..kwccccccak...',
    treats > 2 ? '..kwccggccak...' : '..kwccccccak...',
    treats > 2 ? '..kwcgoogcak...' : '..kwccccccak...',
    treats > 1 ? '..kaggkkggak...' : '..kaccccccak...',
    treats > 0 ? '..kgooggogak...' : '..kaaaaaaaak...',
    '...kkkkkkkk....',
    '.kkkkkkkkkkkkk.',
    'kgggggggggggggk',
    'kboobbbbbooobbk',
    '.kkkkkkkkkkkkk.'
  ]

  const jar = <PixelArt rows={rows} legend={GLASS} px={px} />

  return state === 'ready'
    ? (
      <button type='button' className='farm-jar' aria-label={text} onClick={onOpen}>
        {jar}
      </button>
    )
    : <span className='farm-jar' role='img' aria-label={text}>{jar}</span>
}

export const Ranch = ({ sky, skyline, onSchool, waiting, mood, children }) => (
  <div className='ranch' data-sky={sky} data-light={mood == null ? undefined : moodOf(mood)}>
    <SceneStyle />
    <div className='ranch-sky'>
      {skyline}
      {onSchool && (
        <button type='button' className='barn-door' onClick={() => {
          play('barn')
          onSchool()
        }}>
          <span data-waiting={waiting || undefined}>School</span>
        </button>
      )}
      <span className='ranch-smoke' aria-hidden='true' />
      <span className='ranch-glint' aria-hidden='true' />
    </div>
    {children}
    {RAIN_SKIES.includes(sky) && (
      <div className='ranch-rain' aria-hidden='true'>
        <Rain px={2} />
      </div>
    )}
  </div>
)
