import { artOf, outlined, pathsOf } from '@/app/components/pet/pixel/grid'

const INK = {
  b: 'body', l: 'light', s: 'shade', d: 'deep', e: 'ear', a: 'accent', i: 'ink',
  w: 'white', c: 'cream', p: 'blush', t: 'tongue', o: 'orange', g: 'gold', r: 'red',
  f: 'iron', n: 'night', k: 'bone'
}

const cut = (x, y, ...rows) => pathsOf(outlined(artOf(rows, INK, x, y)), (tone) => tone)

const HAUNCH = cut(5, 14,
  '....llllllllll......',
  '..lllbbbbbbbbbbbl...',
  '.llbbbbbbbbbbbbbbb..',
  'llbbbbbbbbbbbbbbbbb.',
  'lbbbbbbbbbbbbbbbcccc',
  'bbbbbbbbbbbbbbbbcccc',
  'bbbbbbbbbbbbbbbccccs',
  'sbbbbbbbbbbbbcccccks',
  'ssbbbbbbbbccccccccks',
  '.ssssssssskkkkkkkss.'
)

const CHEST = cut(9, 12,
  '.....llllll..',
  '...llbbbbbbb.',
  '..llbbbbbbbbs',
  '.llbbbbbbbbbs',
  '.lbbbbbbbbbbs',
  'lbbbbbbbbbbbs',
  'bbbbbbbbbcccs',
  'bbbbbbbcccccs',
  'bbbbbbccccccs',
  'sbbbbbccccccs',
  'ssbbbbcccccks',
  '.ssssskkkkks.',
  '...sssssss...'
)

const PUFF = cut(2, 15, '.wwc.', 'wccck', 'wccck', 'ccckk', '.kkk.')
const CURL = cut(1, 12,
  '.llll..', 'lbbbbb.', 'bs..bb.', 'bs..bs.', '.ss.bs.', '....bs.', '....bbs', '.....ss'
)

const PLUME = cut(1, 11,
  'cc.....', 'cccl...', 'cccll..', 'ckkbbb.', 'kbbbbbs', 'sbbbbbs', '.sbbbbs', '..sbbbs', '...ssss'
)

const WHIP = cut(1, 9, 'll....', 'lb....', 'ss....', 'bb....', 'lb....', 'ss....',
  '.bb...', '.lb...', '..bb..', '..lbbs', '...sss')

const TAILS = {
  cat: WHIP, fox: PLUME, bunny: PUFF, pig: CURL, monkey: CURL,
  curl: CURL, tuft: PLUME, pom: PUFF, whip: WHIP,
  bear: cut(3, 16, '.ll.', 'lbbs', 'sbbs', '.ss.'),
  panda: cut(3, 16, '.ff.', 'fnnn', 'nnni', '.ii.'),
  dog: cut(1, 13, '.cc...', 'cclb..', 'cc.b..', 'ss..b.', '.bbbb.', '..bbbs', '...sss'),
  dragon: cut(0, 13, '..g....', '.ggg...', '..ob...', '..lb...', '...lb..', '...lbbs', '....bbs'),
  bull: cut(1, 15, '...bbb', '..b...', '..b...', '.b....', '.b....', 'eee...', 'eee...', 'ee....'),
  bird: cut(3, 14, 'aa.....', '.aaa...', '..aaabb', 'aaabbbb', '..aasss'),
  fish: cut(1, 14, 'aa.....', 'aaa....', '.aaaa..', '..aaaab', '.aaaaas', 'aaa....', 'aa.....'),
  robot: cut(3, 13, 'f.f....', 'fff....', 'bbb....', '.f.....', '.f.....', '..fffff')
}

const WING = cut(8, 17, '..llll.', '.lbbbb.', 'llbbbbs', 'bbbbbs.', 'sbbss..', '.ss....')
const FIN = cut(7, 17, 'aaa...', '.aaaa.', 'aaaabb', '.aaabb', 'aa....')

const ARMS = {
  penguin: cut(8, 17, '...llbb', '..lbbbs', '.lbbbs.', 'bbbbs..', 'bbss...', 'ss.....'),
  robot: cut(10, 17, '.fff.', 'fwffn', '.fnn.', '.fnn.', 'fffff', 'f.n.n'),
  monkey: cut(10, 17, '.llb.', 'lbbs.', 'bbbs.', 'sbbss', '.ccck', '.ckkk'),
  alien: cut(10, 17, '.llb.', '.bbs.', '.bbs.', 'lbbsb', 'bsbsb', '.sss.'),
  fish: FIN,
  dragon: FIN
}

const TWO_FEET = ['monkey', 'penguin', 'bird', 'robot', 'alien', 'fish']

export const profileOf = ({ species }, parts) => {
  const biped = !species || TWO_FEET.includes(species)

  return {
    biped,
    tail: TAILS[parts?.tail ?? species],
    arm: ARMS[species] ?? (biped ? WING : null),
    body: biped ? CHEST : HAUNCH
  }
}
