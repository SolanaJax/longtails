import { PixelArt } from '@/app/components/world/PixelArt'

const MARSH = [
  '     bb                ',
  ' bb  oo                ',
  ' oo  oo                ',
  ' oo  bb                ',
  ' bb  g   g             ',
  '  g  g  lg             ',
  'g g  g lg       p      ',
  ' lgg glg       pwpp    ',
  '  lg gg      ppwywp    ',
  '   ggg    lllppwwwplll ',
  'tttgggtttgggglllllggggt',
  '     tttttttttttttttt  '
]

const TONES = {
  b: '#62332e',
  o: '#ea8331',
  g: '#19634f',
  l: '#abcd4a',
  p: '#fc79a6',
  y: '#ffcb31',
  w: '#fffbe3',
  t: '#78d6dd'
}

export const FarmBanner = ({ place, title, children }) => (
  <div className='farm-banner farm-view' data-place={place}>
    {title && <h2 className='farm-sign font-display'>{title}</h2>}
    {place === 'pond' && (
      <div className='reeds' aria-hidden='true'>
        <PixelArt rows={MARSH} legend={TONES} px={3} />
        <PixelArt rows={MARSH} legend={TONES} px={3} />
      </div>
    )}
    {children}
  </div>
)
