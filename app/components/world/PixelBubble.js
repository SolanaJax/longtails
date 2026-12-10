import { PixelArt } from '@/app/components/world/PixelArt'

// A speech bubble for a pixel scene: a pixel box (see .pixel-box in globals.css) with a stepped
// tail. The tail's top row lies on the box's bottom border and opens a gap in it.

const TAIL = [
  'ebbbe',
  '.ebe.',
  '..e..'
]

const TAIL_LEGEND = { e: 'var(--pb-edge)', b: 'var(--pb-bg)' }

const TAIL_STYLE = {
  top: '100%',
  left: 'calc(50% - var(--px) * 2.5)'
}

/**
 * @param {{ px: number, edge: string, bg: string, className?: string, style?: Object,
 *   children?: any }} props edge and bg are CSS colours, usually variables
 */
export const PixelBubble = ({ px, edge, bg, className = '', style, children }) => (
  <span
    className={`pixel-box relative ${ className }`}
    style={{ '--pb-edge': edge, '--pb-bg': bg, ...style }}
  >
    {children}
    <PixelArt rows={TAIL} legend={TAIL_LEGEND} px={px} className='absolute' style={TAIL_STYLE} />
  </span>
)
