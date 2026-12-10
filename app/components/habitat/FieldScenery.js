'use client'

import { useEffect, useRef, useState } from 'react'
import { jarClearOf, landmarkPlaceOf } from '@/app/components/habitat/Scenery'
import {
  BEE,
  CLUSTER_LEGEND,
  CLUSTERS,
  CRITTER_LEGEND,
  GRASS_PATCHES,
  MOWN,
  MOWN_LEGEND,
  PATCH_LEGEND,
  PATH_LEGEND,
  SMALL_LEGEND,
  SMALL_ROWS,
  SNAIL,
  TALL_GRASS,
  TUFT
} from '@/app/components/habitat/sceneryArt'
import {
  nearestOf,
  pathBoxesOf,
  pathCellsOf,
  placeClusters
} from '@/app/components/habitat/sceneryLayout'
import { Butterfly, Firefly, Flip, sizeOf } from '@/app/components/habitat/sceneryParts'
import { pathsOf } from '@/app/components/pet/pixel/grid'
import { PixelArt, PixelPattern } from '@/app/components/world/PixelArt'

// The field's own scenery, behind the pets: grass in soft patches and mown stripes, a dirt path
// from the landmark down a gap between two columns of pets, and clusters (flower beds, tall
// grass, rocks, bushes, a stump, a log, a hay bale, pines on a wide field) in the free spots.
// Butterflies, a bee and a snail by day, fireflies at night. The free spots are read off the
// field on screen, so nothing lands under a pet, a name tag, a bubble, a thing or the pond.

// Everything a cluster must stay clear of.
const BLOCKERS = '.pet-spot > *, [data-thing], [data-pond]'

// The path starts this many grid pixels above the field, on the hill under the landmark.
const PATH_TOP = -3

// On a phone the clusters keep to the field's left and right edges.
const PHONE_EDGE = 0.2

const KINDS = [
  { kind: 'flowerbed', weight: 3 },
  { kind: 'tallgrass', weight: 3 },
  { kind: 'rocks', weight: 2 },
  { kind: 'bush', weight: 2 },
  { kind: 'stump', weight: 1 },
  { kind: 'log', weight: 1 },
  { kind: 'haybale', weight: 1 },
  { kind: 'pine', weight: 2, wide: true }
].map((kind) => ({
  ...kind,
  width: CLUSTERS[kind.kind][0].length,
  height: CLUSTERS[kind.kind].length
}))

const isNarrowKind = (kind) => !kind.wide

const boxIn = (origin) => (node) => {
  const box = node.getBoundingClientRect()

  return {
    x: Math.round(box.left - origin.left),
    y: Math.round(box.top - origin.top),
    w: Math.round(box.width),
    h: Math.round(box.height)
  }
}

const hasSize = (box) => box.w > 0 && box.h > 0

// The middle of each gap between two cells in the field's first row.
const gapsOf = (ground, origin) => {
  const cells = [...ground.querySelectorAll(':scope > ul > li')].map(boxIn(origin))
  const top = cells[0]?.y

  const inFirstRow = (cell) => Math.abs(cell.y - top) < 2

  const row = cells.filter(inFirstRow)

  return row.slice(1).map((cell, index) => {
    return Math.round((row[index].x + row[index].w + cell.x) / 2)
  })
}

const mapOf = (node, ground) => {
  const origin = node.getBoundingClientRect()
  const blocked = [...ground.querySelectorAll(BLOCKERS)].map(boxIn(origin)).filter(hasSize)

  return {
    width: Math.round(origin.width),
    height: Math.round(origin.height),
    blocked,
    gaps: gapsOf(ground, origin)
  }
}

const sameMap = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// The field's size, what is on it and where its column gaps are, measured again when the field
// changes size or its pets, bubbles or things change.
const useFieldMap = () => {
  const box = useRef(null)
  const [map, setMap] = useState(null)

  useEffect(() => {
    const node = box.current
    const ground = node?.parentElement
    if (!ground) return

    let frame = 0

    const measure = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const next = mapOf(node, ground)

        setMap((last) => (sameMap(last, next) ? last : next))
      })
    }

    const isOurs = (record) => node.contains(record.target)

    const resize = new ResizeObserver(measure)
    const mutation = new MutationObserver((records) => {
      if (!records.every(isOurs)) measure()
    })

    resize.observe(ground)
    mutation.observe(ground, { childList: true, subtree: true })
    measure()

    const late = setTimeout(measure, 1500)

    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(late)
      resize.disconnect()
      mutation.disconnect()
    }
  }, [])

  return [box, map]
}

const pathColourOf = (tone) => PATH_LEGEND[tone]

const Path = ({ cells, px, map }) => {
  const columns = map.width / px
  const rows = map.height / px - PATH_TOP

  return (
    <svg
      aria-hidden='true'
      shapeRendering='crispEdges'
      className='sc-dim absolute left-0'
      width={map.width}
      height={rows * px}
      viewBox={`0 ${ PATH_TOP } ${ columns } ${ rows }`}
      style={{ top: PATH_TOP * px }}
    >
      {pathsOf(cells, pathColourOf).map(({ fill, d }) => <path key={fill} fill={fill} d={d} />)}
    </svg>
  )
}

const Cluster = ({ cluster, px, index }) => {
  const style = { left: cluster.x, top: cluster.y }

  if (cluster.kind === 'tallgrass') {
    return (
      <span className='absolute' style={style}>
        <Flip frames={TALL_GRASS} legend={CLUSTER_LEGEND} px={px} time={2} delay={index * 0.37} />
      </span>
    )
  }

  return (
    <PixelArt
      rows={CLUSTERS[cluster.kind]}
      legend={CLUSTER_LEGEND}
      px={px}
      className='sc-dim absolute'
      style={style}
    />
  )
}

const Crest = ({ scene, px }) => {
  const clear = jarClearOf(px)

  return scene.crest.map((item, index) => {
    const { width, height } = sizeOf(SMALL_ROWS[item.kind], px)
    const style = {
      left: `calc(${ clear }px + ${ item.at } * (100% - ${ clear + width }px))`,
      top: -height - px
    }

    return (
      <span key={`crest-${ index }`} className='absolute block' style={style}>
        {item.kind === 'tuft'
          ? <Flip frames={TUFT} legend={SMALL_LEGEND} px={px} time={1.8} delay={index * 0.45} />
          : (
            <PixelArt
              rows={SMALL_ROWS[item.kind]}
              legend={SMALL_LEGEND}
              px={px}
              className='sc-dim block'
            />
            )}
      </span>
    )
  })
}

const isBloom = (cluster) => cluster.kind === 'flowerbed' || cluster.kind === 'tallgrass'

const isLeafy = (cluster) => cluster.kind !== 'rocks' && cluster.kind !== 'log'

const isBed = (cluster) => cluster.kind === 'flowerbed'

// Butterflies over the first flower beds or tall grass, a bee at the first bed, a snail along
// the bottom, fireflies over the leafy clusters at night.
const Life = ({ scene, px, clusters, width }) => {
  const blooms = clusters.filter(isBloom).slice(0, 2)
  const bed = clusters.find(isBed)
  const glows = clusters.filter(isLeafy).slice(0, 5)
  const crawl = width + px * 16
  const steps = Math.round(crawl / px)

  return (
    <>
      {blooms.map((cluster, index) => (
        <Butterfly
          key={`butterfly-${ index }`}
          tone={scene.butterflies[index]}
          px={px}
          path={index}
          style={{ left: cluster.x + cluster.w / 2 - px * 2, top: cluster.y - px * 7 }}
        />
      ))}
      {bed && (
        <span
          className='sc-day sc-buzz absolute'
          style={{ left: bed.x + Math.round(bed.w * 0.6 / px) * px, top: bed.y - px * 3 }}
        >
          <PixelArt rows={BEE} legend={CRITTER_LEGEND} px={px} className='block' />
        </span>
      )}
      <span
        className='sc-day sc-crawl absolute'
        style={{
          left: -px * 8,
          bottom: px,
          '--sc-crawl': `${ crawl }px`,
          animationDuration: `${ steps * 0.7 }s`,
          animationTimingFunction: `steps(${ steps }, end)`,
          animationDelay: `${ scene.snailDelay }s`
        }}
      >
        <PixelArt rows={SNAIL} legend={CRITTER_LEGEND} px={px} className='sc-dim block' />
      </span>
      {glows.map((cluster, index) => (
        <Firefly
          key={`glow-${ index }`}
          px={px}
          delay={index * 1.1}
          style={{ left: cluster.x + cluster.w / 2, top: cluster.y - px * 4 }}
        />
      ))}
    </>
  )
}

/**
 * The field's scenery. Put it in the Ground, before the pets: it stays behind them.
 * @param {{ scene: Object, px: number, wide?: boolean }} props scene from sceneOf, wide a
 *   desktop's field, which may get pines and both landmarks in its sky
 */
export const GroundScenery = ({ scene, px, wide = false }) => {
  const [box, map] = useFieldMap()
  const ready = map && map.width > 0

  const landmark = ready ? landmarkPlaceOf({ scene, px, wide, width: map.width }) : null
  const cells = ready && map.gaps.length > 0
    ? pathCellsOf({
        fromX: Math.round(landmark.middle / px),
        toX: Math.round(nearestOf(map.gaps, landmark.middle) / px),
        top: PATH_TOP,
        rows: Math.floor(map.height / px),
        seed: scene.seed
      })
    : []

  const allowed = (x, width) => wide || x < map.width * PHONE_EDGE ||
    x + width > map.width * (1 - PHONE_EDGE)

  const clusters = ready
    ? placeClusters({
        width: map.width,
        height: map.height,
        px,
        seed: scene.seed,
        blocked: [...map.blocked, ...pathBoxesOf(cells, px)],
        kinds: wide ? KINDS : KINDS.filter(isNarrowKind),
        allowed
      })
    : []

  return (
    <>
      <PixelPattern
        rows={MOWN}
        legend={MOWN_LEGEND}
        px={px}
        className='pointer-events-none absolute inset-0 -z-20 h-full w-full'
      />
      <PixelPattern
        rows={GRASS_PATCHES}
        legend={PATCH_LEGEND}
        px={px}
        className='pointer-events-none absolute inset-0 -z-20 h-full w-full'
      />
      <div ref={box} aria-hidden='true' className='pointer-events-none absolute inset-0 -z-10'>
        {cells.length > 0 && <Path cells={cells} px={px} map={map} />}
        {clusters.map((cluster, index) => (
          <Cluster
            key={`${ cluster.kind }-${ cluster.x }-${ cluster.y }`}
            cluster={cluster}
            px={px}
            index={index}
          />
        ))}
        <Crest scene={scene} px={px} />
        {ready && <Life scene={scene} px={px} clusters={clusters} width={map.width} />}
      </div>
    </>
  )
}
