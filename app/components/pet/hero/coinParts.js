// The plain pet's swappable parts, each drawn by hand: ears, tails and head markings. A token's
// seed picks one of each (see plainPartsOf in coin.js), so every token keeps its own pet.

// Ears are drawn for the left side only, as dots over the bare head; the right ear is the
// mirror. `light` is only on the left ear, where the light comes from. Each kind has its grown
// ears, the kid's smaller ones, and the baby's on the baby's own grid. Columns 9 to 22 stay
// free for the hat and the crown.
export const EARS = {
  round: {
    grown: [
      [3, 0, 'oooo'],
      [2, 1, 'obbbbo'],
      [1, 2, 'obbeebbo'],
      [1, 3, 'obeeeeb'],
      [1, 4, 'obeeebo'],
      [2, 5, 'obbbo'],
      [3, 6, 'oooo']
    ],
    light: [[3, 1, 'll'], [2, 2, 'l']],
    kid: [
      [3, 2, 'ooo'],
      [2, 3, 'obbbo'],
      [2, 4, 'obeeob'],
      [2, 5, 'obeeo'],
      [3, 6, 'oooo']
    ],
    kidLight: [[3, 3, 'l']],
    baby: [
      [2, 0, 'ooo'],
      [1, 1, 'obbbo'],
      [1, 2, 'obeebo'],
      [1, 3, 'obeebo'],
      [2, 4, 'ooo']
    ],
    babyLight: [[2, 1, 'l']]
  },
  pointed: {
    grown: [
      [3, 0, 'o'],
      [2, 1, 'obo'],
      [2, 2, 'obeo'],
      [1, 3, 'obeeooo'],
      [1, 4, 'obeeebo'],
      [1, 5, 'obbbbo'],
      [2, 6, 'oooo']
    ],
    light: [[3, 1, 'l'], [3, 2, 'l'], [2, 3, 'l']],
    kid: [
      [3, 2, 'o'],
      [2, 3, 'oboooo'],
      [2, 4, 'obeeob'],
      [2, 5, 'obbbo'],
      [3, 6, 'oooo']
    ],
    kidLight: [[3, 4, 'l']],
    baby: [
      [1, 0, 'o'],
      [1, 1, 'oo'],
      [1, 2, 'obeo'],
      [1, 3, 'obeeo'],
      [2, 4, 'ooo']
    ],
    babyLight: [[2, 2, 'l']]
  },
  long: {
    grown: [
      [3, 0, 'oo'],
      [2, 1, 'obbo'],
      [2, 2, 'obeo'],
      [2, 3, 'obeo'],
      [2, 4, 'obeo'],
      [2, 5, 'obebb'],
      [3, 6, 'ooob']
    ],
    light: [[3, 1, 'l'], [3, 2, 'l']],
    kid: [
      [3, 1, 'oo'],
      [2, 2, 'obbo'],
      [2, 3, 'obeo'],
      [2, 4, 'obeo'],
      [2, 5, 'obebb'],
      [3, 6, 'ooob']
    ],
    kidLight: [[3, 2, 'l']],
    baby: [
      [3, 0, 'oo'],
      [2, 1, 'obbo'],
      [2, 2, 'obeo'],
      [2, 3, 'obeo'],
      [3, 4, 'oo']
    ],
    babyLight: [[3, 1, 'l']]
  },
  floppy: {
    grown: [
      [4, 2, 'oooo'],
      [3, 3, 'obbbbo'],
      [2, 4, 'obbbbbo'],
      [1, 5, 'obbbbbo'],
      [1, 6, 'obsbbo'],
      [1, 7, 'obssbo'],
      [1, 8, 'ossso'],
      [2, 9, 'ooo']
    ],
    light: [[4, 3, 'll'], [3, 4, 'l']],
    kid: [
      [4, 2, 'ooo'],
      [3, 3, 'obbbo'],
      [2, 4, 'obbbbo'],
      [2, 5, 'obbbo'],
      [2, 6, 'osso'],
      [3, 7, 'oo']
    ],
    kidLight: [[4, 3, 'l']],
    baby: [
      [3, 0, 'ooo'],
      [2, 1, 'obbbo'],
      [1, 2, 'obbbo'],
      [1, 3, 'osso'],
      [2, 4, 'oo']
    ],
    babyLight: [[3, 1, 'l']],
    hearts: [[0, 11], [27, 11]],
    sweat: [[27, 10, 'T'], [27, 11, 'Tu'], [27, 12, 'TT']]
  },
  antennae: {
    grown: [
      [2, 0, 'oo'],
      [1, 1, 'oeeo'],
      [1, 2, 'oddo'],
      [2, 3, 'oo'],
      [4, 3, 'oo'],
      [5, 4, 'o'],
      [6, 5, 'o']
    ],
    light: [[2, 1, 'l']],
    kid: [
      [3, 1, 'oo'],
      [2, 2, 'oeeo'],
      [3, 3, 'oo'],
      [5, 3, 'o'],
      [6, 4, 'o']
    ],
    kidLight: [[3, 2, 'l']],
    baby: [
      [3, 0, 'oo'],
      [2, 1, 'oeeo'],
      [3, 2, 'oo'],
      [5, 2, 'o']
    ],
    babyLight: [[3, 1, 'l']]
  }
}

// Tails, as dots beside the body. Each kind has its tail up, the second wag frame, the tail
// down (also seen from the back), and the kid's smaller three.
export const TAILS = {
  tuft: {
    up: [
      [27, 16, 'ooo'],
      [26, 17, 'owwwo'],
      [26, 18, 'owcbso'],
      [27, 19, 'oobso'],
      [28, 20, 'obso'],
      [28, 21, 'obso'],
      [28, 22, 'obso'],
      [28, 23, 'obso'],
      [26, 24, 'ooobso'],
      [26, 25, 'bbbbso'],
      [26, 26, 'sssso'],
      [25, 27, 'ooooo']
    ],
    wag: [
      [26, 16, 'ooo'],
      [25, 17, 'owwwo'],
      [25, 18, 'owcbso'],
      [26, 19, 'oobso'],
      [27, 20, 'obso'],
      [28, 21, 'obso'],
      [28, 22, 'obso'],
      [28, 23, 'obso'],
      [26, 24, 'ooobso'],
      [26, 25, 'bbbbso'],
      [26, 26, 'sssso'],
      [25, 27, 'ooooo']
    ],
    down: [
      [26, 24, 'oooo'],
      [26, 25, 'bbbwo'],
      [26, 26, 'ssswo'],
      [25, 27, 'oooooo']
    ],
    kid: {
      up: [
        [25, 19, 'ooo'],
        [24, 20, 'owwwo'],
        [24, 21, 'owcbso'],
        [25, 22, 'oobso'],
        [26, 23, 'obso'],
        [24, 24, 'ooobso'],
        [24, 25, 'bbbbso'],
        [24, 26, 'sssso'],
        [23, 27, 'oooooo']
      ],
      wag: [
        [24, 19, 'ooo'],
        [23, 20, 'owwwo'],
        [23, 21, 'owcbso'],
        [24, 22, 'oobso'],
        [25, 23, 'obso'],
        [24, 24, 'ooobso'],
        [24, 25, 'bbbbso'],
        [24, 26, 'sssso'],
        [23, 27, 'oooooo']
      ],
      down: [
        [24, 25, 'oooo'],
        [24, 26, 'bbbwo'],
        [23, 27, 'oooooo']
      ]
    }
  },
  curl: {
    up: [
      [27, 18, 'oooo'],
      [26, 19, 'oblbbo'],
      [26, 20, 'obooso'],
      [26, 21, 'oboobo'],
      [26, 22, 'osbbso'],
      [27, 23, 'oobso'],
      [26, 24, 'oobso'],
      [26, 25, 'bbbso'],
      [26, 26, 'ssso'],
      [25, 27, 'oooo']
    ],
    wag: [
      [26, 18, 'oooo'],
      [25, 19, 'oblbbo'],
      [25, 20, 'obooso'],
      [25, 21, 'oboobo'],
      [25, 22, 'osbbso'],
      [26, 23, 'oobso'],
      [26, 24, 'oobso'],
      [26, 25, 'bbbso'],
      [26, 26, 'ssso'],
      [25, 27, 'oooo']
    ],
    down: [
      [26, 23, 'ooo'],
      [26, 24, 'bbbo'],
      [26, 25, 'boobo'],
      [26, 26, 'ssbso'],
      [25, 27, 'ooooo']
    ],
    kid: {
      up: [
        [25, 20, 'ooo'],
        [24, 21, 'oblbo'],
        [24, 22, 'oboso'],
        [24, 23, 'osbso'],
        [24, 24, 'oobo'],
        [24, 25, 'bbso'],
        [24, 26, 'sso'],
        [23, 27, 'oooo']
      ],
      wag: [
        [24, 20, 'ooo'],
        [23, 21, 'oblbo'],
        [23, 22, 'oboso'],
        [23, 23, 'osbso'],
        [24, 24, 'oobo'],
        [24, 25, 'bbso'],
        [24, 26, 'sso'],
        [23, 27, 'oooo']
      ],
      down: [
        [24, 24, 'ooo'],
        [24, 25, 'bbbo'],
        [24, 26, 'sobo'],
        [23, 27, 'ooooo']
      ]
    }
  },
  pom: {
    up: [
      [27, 20, 'o.o'],
      [26, 21, 'owowo'],
      [25, 22, 'owwwwo'],
      [25, 23, 'owwwwco'],
      [25, 24, 'owwwco'],
      [25, 25, 'owwcco'],
      [26, 26, 'occo'],
      [25, 27, 'ooooo']
    ],
    wag: [
      [26, 20, 'o.o'],
      [25, 21, 'owowo'],
      [25, 22, 'owwwwo'],
      [25, 23, 'owwwco'],
      [25, 24, 'owwwco'],
      [25, 25, 'owwcco'],
      [26, 26, 'occo'],
      [25, 27, 'ooooo']
    ],
    down: [
      [26, 23, 'ooo'],
      [25, 24, 'owwwo'],
      [25, 25, 'owwco'],
      [25, 26, 'occco'],
      [25, 27, 'ooooo']
    ],
    kid: {
      up: [
        [24, 22, 'ooo'],
        [23, 23, 'owwwo'],
        [23, 24, 'owwwco'],
        [23, 25, 'owwco'],
        [23, 26, 'occo'],
        [23, 27, 'oooo']
      ],
      wag: [
        [23, 22, 'ooo'],
        [23, 23, 'owwwo'],
        [23, 24, 'owwwco'],
        [23, 25, 'owwco'],
        [23, 26, 'occo'],
        [23, 27, 'oooo']
      ],
      down: [
        [24, 24, 'ooo'],
        [23, 25, 'owwco'],
        [23, 26, 'occo'],
        [23, 27, 'ooooo']
      ]
    }
  },
  whip: {
    up: [
      [29, 13, 'oo'],
      [28, 14, 'oeeo'],
      [28, 15, 'odeo'],
      [28, 16, 'oddo'],
      [28, 17, 'oobo'],
      [28, 18, 'obo'],
      [28, 19, 'obo'],
      [28, 20, 'obo'],
      [28, 21, 'obo'],
      [28, 22, 'obo'],
      [28, 23, 'obo'],
      [27, 24, 'oobo'],
      [26, 25, 'bbbo'],
      [26, 26, 'sso'],
      [25, 27, 'oooo']
    ],
    wag: [
      [27, 13, 'oo'],
      [26, 14, 'oeeo'],
      [26, 15, 'odeo'],
      [26, 16, 'oddo'],
      [27, 17, 'oob'],
      [27, 18, 'obo'],
      [28, 19, 'obo'],
      [28, 20, 'obo'],
      [28, 21, 'obo'],
      [28, 22, 'obo'],
      [28, 23, 'obo'],
      [27, 24, 'oobo'],
      [26, 25, 'bbbo'],
      [26, 26, 'sso'],
      [25, 27, 'oooo']
    ],
    down: [
      [26, 25, 'oooooo'],
      [26, 26, 'bboeeo'],
      [25, 27, 'ooooddo']
    ],
    kid: {
      up: [
        [26, 17, 'oo'],
        [25, 18, 'oeeo'],
        [25, 19, 'oddo'],
        [25, 20, 'oobo'],
        [26, 21, 'obo'],
        [26, 22, 'obo'],
        [26, 23, 'obo'],
        [25, 24, 'oobo'],
        [24, 25, 'bbbo'],
        [24, 26, 'sso'],
        [23, 27, 'oooo']
      ],
      wag: [
        [24, 17, 'oo'],
        [23, 18, 'oeeo'],
        [23, 19, 'oddo'],
        [24, 20, 'oob'],
        [25, 21, 'obo'],
        [26, 22, 'obo'],
        [26, 23, 'obo'],
        [25, 24, 'oobo'],
        [24, 25, 'bbbo'],
        [24, 26, 'sso'],
        [23, 27, 'oooo']
      ],
      down: [
        [24, 25, 'oooooo'],
        [24, 26, 'bboeeo'],
        [23, 27, 'ooooddo']
      ]
    }
  }
}

// Markings over the head, in the ramp's own tones. They stay off the eyes (columns 8 to 11 and
// 20 to 23, rows 5 to 11), the mouth (columns 12 to 19, rows 11 to 14) and the cheeks, so every
// face draws cleanly on top. `back` is what shows from behind and `baby` is on the baby's grid.
export const MARKINGS = {
  none: { grown: [], back: [], baby: [] },
  blaze: {
    grown: [
      [14, 4, 'wwww'],
      [15, 5, 'ww'],
      [15, 6, 'ww'],
      [15, 7, 'ww'],
      [15, 8, 'cc']
    ],
    back: [],
    baby: [[11, 1, 'ww'], [11, 2, 'cc']]
  },
  spots: {
    grown: [
      [12, 4, 'ee'],
      [12, 5, 'e'],
      [18, 4, 'eee'],
      [18, 5, 'ee'],
      [7, 12, 'e'],
      [7, 13, 'ee']
    ],
    back: [
      [12, 4, 'ee'],
      [12, 5, 'e'],
      [18, 4, 'eee'],
      [18, 5, 'ee'],
      [15, 9, 'ee'],
      [16, 10, 'e']
    ],
    baby: [[10, 1, 'ee'], [14, 2, 'e']]
  },
  tufts: {
    grown: [
      [5, 10, 'ow'],
      [4, 11, 'oww'],
      [5, 12, 'ow'],
      [4, 13, 'owww'],
      [5, 14, 'oo']
    ],
    mirrored: true,
    back: [
      [5, 10, 'ob'],
      [4, 11, 'obb'],
      [5, 12, 'ob'],
      [4, 13, 'obbb'],
      [5, 14, 'oo']
    ],
    baby: []
  },
  stripes: {
    grown: [
      [12, 4, 'e'],
      [12, 5, 'e'],
      [15, 4, 'ee'],
      [15, 5, 'ee'],
      [15, 6, 'ee'],
      [19, 4, 'e'],
      [19, 5, 'e'],
      [7, 8, 'e'],
      [7, 10, 'e'],
      [24, 8, 'e'],
      [24, 10, 'e']
    ],
    back: [
      [12, 4, 'e'],
      [12, 5, 'e'],
      [15, 4, 'ee'],
      [15, 5, 'ee'],
      [15, 6, 'ee'],
      [19, 4, 'e'],
      [19, 5, 'e'],
      [7, 9, 'ee'],
      [23, 9, 'ee'],
      [7, 12, 'ee'],
      [23, 12, 'ee']
    ],
    baby: [[11, 1, 'ee'], [11, 2, 'e']]
  }
}
