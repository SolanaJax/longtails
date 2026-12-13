import { LivePet } from '@/app/components/pet/sprite/LivePet'
import { PixelArt } from '@/app/components/world/PixelArt'

const HEN = [
  '      ## ##         ',
  '     #rr#rr#        ',
  '     #rrrrr#        ',
  '    ########    ##  ',
  '   #wwwwwwww#  #yy# ',
  '   #w##wwwww# #yyo# ',
  '  ##w##wwwss##yyo#  ',
  ' #yy#wwwsssss#oo##  ',
  '#ooo#wws#####s##yy# ',
  ' ####ws#yyooo#s#oo# ',
  '   #rs#yygyyyo#s##  ',
  '   #rs#ygggyyo#s#   ',
  '    #ss#ygyyo#ss#   ',
  '     #ss#ooo#ss#    ',
  '      #########     ',
  '        #o# #o#     ',
  '       #oo##oo#     ',
  '       ### ###      '
]

const BRASS = {
  '#': '#30213a',
  r: '#ef4745',
  w: '#fffbdd',
  s: '#ffcc75',
  y: '#ffb733',
  g: '#fffaae',
  o: '#c46726'
}

const STRUT = [
  ...HEN.slice(0, 15),
  '       #o#   #o#    ',
  '      #oo#   #oo#   ',
  '      ###    ###    '
]

export const PlanHen = ({ px, step = false }) => (
  <PixelArt rows={step ? STRUT : HEN} legend={BRASS} px={px} />
)

const STAR = [
  '.....#.....',
  '....#y#....',
  '....#g#....',
  '####ggy####',
  '#ygggggyyy#',
  '.#yggggyy#.',
  '..#yggyy#..',
  '..#yyyyy#..',
  '.#yy###yy#.',
  '.#y#...#y#.',
  '.##.....##.'
]

const Medal = () => <PixelArt rows={STAR} legend={BRASS} className='plan-medal' px={2} />

export const PlanPair = ({ state, wear, finish = false, outcome = null }) => (
  <div className='plan-pair' data-finish={finish || undefined} aria-hidden='true'>
    <div>
      {outcome === 'won' && <Medal />}
      <LivePet state={state} wear={wear} size={finish ? 64 : 96} />
      <span>You</span>
    </div>
    <div>
      {outcome === 'lost' && <Medal />}
      <PlanHen px={finish ? 3 : 4} />
      <span>Plan</span>
    </div>
  </div>
)
