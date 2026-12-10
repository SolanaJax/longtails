// How each kind of animal changes the longtail. Every species is still the same round body,
// outline and face; only the parts that make it readable change: ears, nose, tail, belly.
//
// ears: ear kinds from parts/Ears, each drawn where its own anchor says
// shapes, markings: the seed picks one of these, so two dogs still look different
// tail: kind 'long' (the usual tail, `length` times as long), 'stub', 'curly', 'fan', 'fin' or
// 'none'
// snout: the face part from parts/Snout. beak hides the mouth and opens with it
// belly: the belly from parts/Body. eyes: changes to the eye size and place
// limbs: the colour of arms and feet, when it is not the body's

export const SPECIES_LOOKS = {
  dog: {
    ears: ['dog'],
    shapes: ['round', 'bean', 'pear'],
    markings: ['none', 'patch', 'spots', 'socks'],
    tail: { kind: 'long', length: 0.5, tip: 'none', width: 1.15, curl: 0.45 },
    snout: 'dog',
    belly: 'plain'
  },
  cat: {
    ears: ['cat'],
    shapes: ['round', 'pear', 'tall'],
    markings: ['none', 'stripes', 'socks', 'patch'],
    tail: { kind: 'long', length: 1, tip: 'none', width: 0.8 },
    snout: 'cat',
    catMouth: true,
    belly: 'plain'
  },
  frog: {
    ears: ['frogEye'],
    shapes: ['bean', 'mochi'],
    markings: ['none', 'spots'],
    tail: { kind: 'none' },
    snout: 'frog',
    belly: 'plain',
    eyes: { lift: 0.62, gap: 1.18, size: 1.02 },
    feet: 'webbed'
  },
  bear: {
    ears: ['bear'],
    shapes: ['round', 'pear', 'mochi'],
    markings: ['none', 'socks'],
    tail: { kind: 'stub' },
    snout: 'bear',
    belly: 'plain'
  },
  panda: {
    ears: ['panda'],
    shapes: ['round', 'pear', 'mochi'],
    markings: ['none'],
    tail: { kind: 'stub', dark: true },
    snout: 'panda',
    belly: 'plain',
    limbs: 'dark'
  },
  monkey: {
    ears: ['monkey'],
    shapes: ['round', 'pear', 'tall'],
    markings: ['none', 'cap'],
    tail: { kind: 'long', length: 1.15, tip: 'none', width: 0.75, curl: 1.3 },
    snout: 'monkey',
    belly: 'plain'
  },
  penguin: {
    ears: [],
    shapes: ['tall', 'pear'],
    markings: ['none'],
    tail: { kind: 'none' },
    snout: 'penguin',
    belly: 'penguin',
    feet: 'beak'
  },
  bird: {
    ears: ['crest'],
    shapes: ['round', 'pear'],
    markings: ['none', 'cap'],
    tail: { kind: 'fan' },
    snout: 'bird',
    belly: 'plain',
    feet: 'beak'
  },
  fish: {
    ears: ['fin'],
    shapes: ['bean', 'round'],
    markings: ['none', 'spots'],
    tail: { kind: 'fin' },
    snout: 'fish',
    belly: 'scales'
  },
  pig: {
    ears: ['pig'],
    shapes: ['round', 'bean', 'mochi'],
    markings: ['none', 'spots'],
    tail: { kind: 'curly' },
    snout: 'pig',
    belly: 'plain'
  },
  bunny: {
    ears: ['bunny'],
    shapes: ['round', 'pear', 'tall'],
    markings: ['none', 'socks', 'patch'],
    tail: { kind: 'stub', puff: true },
    snout: 'bunny',
    belly: 'plain'
  },
  fox: {
    ears: ['fox'],
    shapes: ['pear', 'tall', 'round'],
    markings: ['none', 'socks'],
    tail: { kind: 'long', length: 0.8, tip: 'brush', width: 1.9, curl: 0.7 },
    snout: 'fox',
    belly: 'fox'
  },
  dragon: {
    ears: ['dragonHorn'],
    shapes: ['round', 'pear', 'bean'],
    markings: ['none', 'spots'],
    tail: { kind: 'long', length: 1, tip: 'diamond', width: 1.1 },
    snout: 'dragon',
    belly: 'dragon',
    wings: true
  },
  bull: {
    ears: ['bullHorn'],
    shapes: ['bean', 'mochi', 'round'],
    markings: ['none', 'patch'],
    tail: { kind: 'long', length: 0.75, tip: 'tuft', width: 0.6 },
    snout: 'bull',
    belly: 'plain'
  },
  robot: {
    ears: ['bolt', 'aerial'],
    shapes: ['mochi', 'bean'],
    markings: ['none'],
    tail: { kind: 'long', length: 0.75, tip: 'plug', width: 0.5, even: true },
    snout: 'robot',
    belly: 'robot'
  },
  alien: {
    ears: ['antenna'],
    shapes: ['pear', 'tall', 'round'],
    markings: ['none', 'spots'],
    tail: { kind: 'none' },
    snout: 'alien',
    belly: 'plain',
    eyes: { lift: 0, gap: 1.08, size: 1.2 }
  }
}

export const lookOf = (species) => SPECIES_LOOKS[species] ?? null
