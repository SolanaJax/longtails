import { badgeArtOf } from '@/app/lib/share/badge'

/**
 * A badge's pixel picture (lib/share/badgeIcons.js), crisp at any size. No hooks, so it renders
 * on the server too.
 * @param {{ badge: string, earned?: boolean, size?: number, title?: string|null }} props `size`
 *   in pixels; `title` what a screen reader says, null when a label is next to it
 */
export const BadgeArt = ({ badge, earned = true, size = 40, title = null }) => {
  const art = badgeArtOf({ badge, earned })
  if (!art) return null

  return (
    <svg
      width={size}
      height={Math.round((size * art.height) / art.width)}
      viewBox={`0 0 ${ art.width } ${ art.height }`}
      shapeRendering='crispEdges'
      role={title ? 'img' : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
      className='shrink-0'
    >
      {art.paths.map(({ fill, d }) => <path key={fill} fill={fill} d={d} />)}
    </svg>
  )
}
