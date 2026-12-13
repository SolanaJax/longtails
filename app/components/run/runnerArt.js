const EARS = {
  cat: ['b........b', 'bhb....bhb', 'bppbhhbhpb', 'sppbbbbpps'],
  fox: ['n........n', 'nb......bn', 'bccbhhbbcb', 'sccbbbbccs'],
  dog: ['..hhbbbb', 'ssbhbbbbss', 'dsbbbbbbds', 'ndbbbbbbnd', 'nd......nd', '.d......d'],
  dragon: ['g.......g', 'ggbb.bggg', 'bgbbbbbbb', 'aabbbbbbs'],
  pig: ['ss......ss', 'bpb....bpb', '.ppbhhbbp', '.ssbbbbbs'],
  bear: ['.bb....bb', 'bppbhhbbpb', 'sppbbbbpps', '.sbbbbbbs'],
  panda: ['.nn....nn', 'nnnbhhbbnn', 'nnnbbbbnnn', '.nbbbbbbn'],
  bull: ['c........c', 'cu......uc', 'uuuhhbbuuu', 'bssbbbbssb'],
  frog: ['.hh....hh', 'bwwbbbbwwb', 'bwkbbbbwkb', 'skkbbbbkks'],
  bunny: ['cc..cc', 'cpc.cpc', 'cpc.cpc', '.cpccpc', '.ccbcc'],
  monkey: ['.bb....bb', 'bppbhhbbpb', 'bppccccpps', '.sccccccs'],
  plain: ['..a..a', '.hhbbba', 'hbbbbbs'],
  robot: ['....gg', '....jj', '....F', '.hbbbbbbh'],
  bird: ['..h.b', '...bbb', '.hhbbbbb'],
  alien: ['q........q', 'QF......FQ', '..FhhhhF', '.hbbbbbbb']
}

const HATS = {
  bow: ['pp...pp', 'pttrttp', 'rr...rr'],
  flower: ['..pp', '.pgYp', '..tt'],
  partyHat: ['...Y', '..qq', '..ppp', '.aaaaa'],
  beanie: ['...pp', '..rrr', '.rtrrr', 'rrrrrrr'],
  headphones: ['.FFFFF', 'F.....F', 'Qa....F', 'QQ'],
  hat: ['.FFFFF', '.FFFFF', '.aaaaa', 'zzzzzzz'],
  halo: ['.YYYYY', 'g.....g', '.ggggg'],
  crown: ['g..Y..g', 'YYgYgYY', 'gggrggg'],
  gradCap: ['...zz', 'FzzzzzzF', 'g.zzzzz', 'g'],
  detective: ['..iii', '.iuiui', 'iiiiiuiu'],
  chefHat: ['ww.ww.ww', 'wwwwwwww', '.wwwwww', '.uuuuuu'],
  captain: ['.wwwwww', 'wwwwYwww', '.zzzzzzz'],
  nightcap: ['.hhbbb', 'w..bbbb', '..bbhbb', '.wwwwwww'],
  hardHat: ['..gYg', '.gYYgg', 'gggggggg'],
  wizardHat: ['.gg', '..bbb', '..bgbb', '.bbbbbbb'],
  calendarHat: ['.rrrrrr', '.wwbwwb', '.wcwccc', 'sssssss']
}

const TAILS = {
  fox: ['ccc', 'uccbbb', '.sbbbbbs', '..sssss'],
  dog: ['.cc', '.sb', '..bb', '...ss'],
  cat: ['.m', 'mb', 'b', 'sbbb', '.sss'],
  plain: ['.hhhb', 'hbbbs', 'bsbbs', 'bbssb', '.sssbb'],
  pig: ['.pp', 'p.p', '.ppp'],
  monkey: ['.bb', 'b.b', 'bsb', 'b..b', '.sss'],
  dragon: ['a', 'ba', 'bba', '.bbba', '..sss'],
  bull: ['.bbb', 'n..b', 'n...b'],
  bunny: ['.cc', 'cwwc', 'ucc']
}

const REAR = [[0, 0], [-2, 0], [-3, 1], [-3, 3], [-1, 3], [1, 2], [3, 1], [2, 0]]
const FRONT = [[0, 2], [1, 3], [3, 3], [4, 2], [3, 0], [1, 0], [-1, 0], [-2, 1]]
const LIFT = [0, 0, 1, 2, 1, 0, 0, 1]

const outline = (grid) => grid.map((row, y) => row.map((c, x) => {
  if (c) return c

  const edge = row[x - 1] || row[x + 1] || grid[y - 1]?.[x] || grid[y + 1]?.[x]

  return edge ? 'k' : '.'
}).join(''))

// The chart tests x = -7..7 and height 18. Keep the weight on those cells, with room for ears.
export const runnerRows = (kind, action, phase, items = [], stage, reacting) => {
  const grid = Array.from({ length: 24 }, () => Array(24).fill(''))
  const draw = (x, y, rows) => {
    rows.forEach((row, i) => [...row].forEach((c, j) => {
      if (c !== '.' && y + i <= 20 && grid[y + i]) grid[y + i][x + j] = c
    }))
  }

  const run = action === 'run'
  const launch = action === 'takeoff'
  const jump = action === 'air' || launch
  const low = action === 'land'
  const tick = run ? phase : jump ? 3 : 0
  const small = stage === 'baby' ? 2 : Number(stage === 'kid')
  const up = run ? LIFT[tick] : launch ? 2 : low ? -2 : 0
  const fin = kind === 'fish'
  const wing = kind === 'penguin' || kind === 'bird'
  const robot = kind === 'robot'
  const high = kind === 'frog' || kind === 'alien'
  const y = 8 - up + small + Number(fin) * 2 - Number(low && small > 0)
  const wag = jump ? [0, -1, -2, -1, 0, 1, 2, 1][phase] : Number(tick > 3) - Number(tick === 2)

  draw(2 + small, 12 - up + wag, TAILS[kind] ?? [])
  if (fin) {
    draw(3, y + wag, ['a', 'ga...aa', 'gAabbba', 'aa', 'a'])
    draw(8, y - 3, ['aa', 'aga', 'aagb'])
  }
  const foot = (x, [dx, dy], far) => {
    const tone = far ? 'd' : 'b'
    const left = x + dx
    const base = 20 - dy
    for (let row = 16 - up; row < base; row += 1) {
      const col = x + Math.round(dx * (row - 15 + up) / (base - 15 + up))
      draw(col, row, [tone.repeat(2)])
    }
    const hoof = kind === 'pig' || kind === 'bull'
    const toe = wing ? 'ggjj' : hoof ? 'nnn' : robot ? 'QQF' : 'ccu'
    draw(left, base - 1, [tone.repeat(2), far ? 'ddd' : toe])
  }

  if (!fin && kind !== 'alien') {
    const back = run ? REAR[tick] : launch ? [-3, 0] : jump ? [-2, 2] : [0, 0]
    const front = run ? FRONT[tick] : launch ? [3, 3] : jump ? [2, 4] : [0, 0]
    if (wing || robot) {
      foot(12, front, true)
      foot(9, back, false)
    } else {
      if (run) {
        foot(8, REAR[(tick + 2) % 8], true)
        foot(13, FRONT[(tick + 2) % 8], true)
      }
      foot(7 + small, back, false)
      foot(13, front, false)
    }
  }

  draw(6 + small, 13 - up, ['.hhbbbbb', 'hbbbbbccc', 'bbbbbbccc', 'sbbbcccc', '.sssuuc'])
  if (wing || fin) draw(5, y + 5 + wag, ['.bbbbb', 'hbbbs', '.sss'])
  if (robot) draw(7, y + 5, ['.zzzzz', 'zzqzqz', 'QzzrzF', 'QFzzzF'])
  if (kind === 'alien') draw(6, y + 7, ['.qqqqqqqq', 'QQgQQgQQgQ', '.FFFFFzz'])
  if (items.includes('scarf')) draw(5, y + 6, ['rr..rrrrrrr', '..rrrtttrr'])

  draw(8, y, ['.hhbbbbbb', 'hbbbbbbbbs', 'bbbbbbbbbs', 'bbbbbbbbbs', 'sbbccccccc',
    '.scccccccu', '..suuuuuu'])

  draw(8, y - (kind === 'bunny' ? 5 : 3), EARS[kind] ?? [])
  if (kind === 'penguin') draw(10, y, ['.ccccc', 'cwccccc', 'cccccccu', 'cccccccu'])
  if (kind === 'dragon') draw(4, y + 3 + wag, ['g', 'ggg', 'aggaa', 'aagaa', 'a.a'])
  if (kind === 'panda') draw(10, y + 1, ['.nnnn', 'nnnnn', 'nnnn'])
  if (robot) draw(8, y, ['.hhhhbbbb', 'hzzzzzzzzb', 'Qzzqzzzzqz', 'Qzzqzzzzqz', '.FzzzzzFz'])
  if (!robot && !high) draw(12, y + 1, ['wk', 'kk', 'kk', 'p'])
  if (kind === 'alien') draw(10, y, ['.zzzz', 'zwqzzk', 'zqqzzk', '.zzzz'])
  if (kind === 'frog') draw(9, y + 1, ['wbbbbbwb', 'ppbbbbpp', '..k..k', '...kk'])
  else if (wing) draw(16, y + 3, ['ggg', 'jj'])
  else if (kind === 'pig' || kind === 'bull') draw(14, y + 3, ['.ppp', 'ptptp', '.ttt'])
  else if (fin) draw(16, y + 4, ['ppp', 'tt'])
  else draw(16, y + 3, ['kk', 'ck'])
  if (reacting) draw(14, y + 5, ['ot', 'tt'])
  if (items.includes('shades') || items.includes('glasses')) {
    draw(9, y + 1, ['zzzzzzzzz', '..Qzzz.zz', '...zz..zz'])
  }
  const hat = items.find((item) => HATS[item])
  if (hat) draw(9, y - 4, HATS[hat])

  return outline(grid)
}
