import { MEALS } from '@/app/components/pet/lib/appetite'

// The pet's motion. It ships inside each SVG, so a pet also moves in the pop-out window and in
// any other document. Every move is frame based, like an old handheld: parts jump a whole grid
// pixel at a time (steps, never a glide) and two frame parts swap with opacity. Only transform
// and opacity change, so a field of pets stays smooth. --lt-tempo (seconds per cycle) comes
// from the pet's energy. With no CSS at all a pet shows its first frame, which is a good still.

const KEYFRAMES = `
@keyframes lt-breathe {
  0% { transform: translateY(0) }
  50%, 100% { transform: translateY(1px) }
}
@keyframes lt-blink-open {
  0% { opacity: 1 }
  94%, 100% { opacity: 0 }
}
@keyframes lt-blink-shut {
  0% { opacity: 0 }
  94%, 100% { opacity: 1 }
}
@keyframes lt-frame-a {
  0% { opacity: 1 }
  50%, 100% { opacity: 0 }
}
@keyframes lt-frame-b {
  0% { opacity: 0 }
  50%, 100% { opacity: 1 }
}
@keyframes lt-bounce {
  0% { transform: translateY(0) }
  50%, 100% { transform: translateY(-1px) }
}
@keyframes lt-hop {
  0% { transform: translateY(0) }
  20% { transform: translateY(-2px) }
  40% { transform: translateY(-3px) }
  60% { transform: translateY(-2px) }
  80%, 100% { transform: translateY(0) }
}
@keyframes lt-shiver {
  0% { transform: translateX(0) }
  50%, 100% { transform: translateX(1px) }
}
@keyframes lt-rock {
  0% { transform: translateX(0) }
  25% { transform: translateX(-1px) }
  50% { transform: translateX(0) }
  75%, 100% { transform: translateX(1px) }
}
@keyframes lt-fall {
  0% { transform: translateY(0); opacity: 1 }
  25% { transform: translateY(1px) }
  50% { transform: translateY(2px) }
  75% { transform: translateY(3px); opacity: 1 }
  90%, 100% { transform: translateY(3px); opacity: 0 }
}
@keyframes lt-drip {
  0% { transform: translateY(0) }
  60%, 100% { transform: translateY(1px) }
}
@keyframes lt-rise {
  0% { transform: translate(0, 0); opacity: 1 }
  33% { transform: translate(0, -1px) }
  66% { transform: translate(0, -2px); opacity: 1 }
  90%, 100% { transform: translate(0, -2px); opacity: 0 }
}
@keyframes lt-float {
  0% { transform: translateY(0) }
  25% { transform: translateY(-1px) }
  50% { transform: translateY(-2px) }
  75%, 100% { transform: translateY(-1px) }
}
@keyframes lt-heart {
  0% { transform: translateY(1px); opacity: 1 }
  20% { transform: translateY(-1px) }
  40% { transform: translateY(-3px) }
  60% { transform: translateY(-5px) }
  80% { transform: translateY(-7px); opacity: 1 }
  100% { transform: translateY(-7px); opacity: 0 }
}
@keyframes lt-puff {
  0% { transform: translate(0, 0); opacity: 0 }
  50% { transform: translate(0, 0); opacity: 1 }
  75% { transform: translate(1px, -1px); opacity: 1 }
  100% { transform: translate(1px, -1px); opacity: 0 }
}
@keyframes lt-wobble {
  0% { transform: translateX(0) }
  76% { transform: translateX(-1px) }
  82% { transform: translateX(1px) }
  88% { transform: translateX(-1px) }
  94%, 100% { transform: translateX(0) }
}
@keyframes lt-bite {
  0% { transform: translate(var(--lt-from-x), var(--lt-from-y)); opacity: 0 }
  10% { transform: translate(var(--lt-from-x), var(--lt-from-y)); opacity: 1 }
  35% { transform: translate(var(--lt-mid-x), var(--lt-mid-y)); opacity: 1 }
  60% { transform: translate(var(--lt-near-x), var(--lt-near-y)); opacity: 1 }
  80% { transform: translate(0, 0); opacity: 1 }
  100% { transform: translate(0, 0); opacity: 0 }
}
@keyframes lt-show {
  0% { opacity: 1 }
  50%, 100% { opacity: 0 }
}
@keyframes lt-appear {
  0% { opacity: 0 }
  100% { opacity: 1 }
}
@keyframes lt-yum-hop {
  0% { transform: translateY(0) }
  25% { transform: translateY(-2px) }
  50% { transform: translateY(-3px) }
  75%, 100% { transform: translateY(0) }
}
`

const IDLE = `
.lt-pet { overflow: hidden; user-select: none; -webkit-tap-highlight-color: transparent }
.lt-pet .lt-upper { animation: lt-breathe calc(var(--lt-tempo) * 0.9) step-end infinite }
.lt-pet .lt-blink-open { animation: lt-blink-open calc(var(--lt-tempo) + 2.6s) step-end infinite }
.lt-pet .lt-blink-shut { animation: lt-blink-shut calc(var(--lt-tempo) + 2.6s) step-end infinite }
.lt-pet .lt-frame-a { animation: lt-frame-a 0.8s step-end infinite }
.lt-pet .lt-frame-b { animation: lt-frame-b 0.8s step-end infinite }
.lt-pet .lt-wag { animation-duration: calc(var(--lt-tempo) * 0.35) }
.lt-pet .lt-wave { animation-duration: 0.5s }
.lt-pet .lt-mouth { animation-duration: 0.9s }
.lt-pet .lt-confetti { animation-duration: 0.5s }
.lt-pet .lt-fast { animation-duration: 0.36s }
.lt-pet .lt-twinkle { animation: lt-frame-a 1.2s step-end infinite }
`

const MOODS = `
.lt-mood-ecstatic .lt-root { animation: lt-hop calc(var(--lt-tempo) * 0.4) step-end infinite }
.lt-mood-happy .lt-root { animation: lt-bounce calc(var(--lt-tempo) * 0.45) step-end infinite }
.lt-mood-calm .lt-upper { animation-duration: calc(var(--lt-tempo) * 1.4) }
.lt-mood-worried .lt-root { animation: lt-rock calc(var(--lt-tempo) * 0.6) step-end infinite }
.lt-mood-sad .lt-upper { animation-duration: calc(var(--lt-tempo) * 1.8) }
.lt-mood-devastated .lt-upper { animation-duration: 0.5s }
.lt-pet .lt-tear { animation: lt-fall 1.6s step-end infinite }
.lt-pet .lt-sweat { animation: lt-fall 1.4s step-end infinite }
.lt-pet .lt-drool { animation: lt-drip 1.2s step-end infinite }
.lt-pet .lt-shake { animation: lt-shiver 0.3s step-end infinite }
`

const CONDITIONS = `
.lt-is-asleep .lt-root { animation: none }
.lt-is-asleep .lt-upper { animation-duration: 3.2s }
.lt-pet .lt-z { animation: lt-rise 2.4s step-end infinite }
.lt-pet .lt-z-late { animation-delay: -1.2s }
.lt-is-nervous .lt-jitter { animation: lt-shiver 0.16s step-end infinite }
.lt-pet .lt-friend { animation: lt-bounce 0.9s step-end infinite }
.lt-pet .lt-friend-late { animation-delay: -0.45s }
`

const STATES = `
.lt-ghost .lt-root { animation: lt-float 2.4s step-end infinite }
.lt-egg .lt-wobble { animation: lt-wobble calc(var(--lt-tempo) * 1.6) step-end infinite }
.lt-egg.lt-mood-devastated .lt-wobble, .lt-egg.lt-is-nervous .lt-wobble {
  animation-duration: calc(var(--lt-tempo) * 0.6)
}
.lt-sulking .lt-root { animation: none }
.lt-pet .lt-puff { animation: lt-puff calc(var(--lt-tempo) * 1.2) step-end infinite }
.lt-reacting .lt-root { animation: lt-hop 0.5s step-end 2 }
.lt-pet .lt-heart { animation: lt-heart 1.2s step-end both }
.lt-pet .lt-heart-1 { animation-delay: 0.12s }
.lt-pet .lt-heart-2 { animation-delay: 0.24s }
`

const fixed = (seconds) => `${ Number(seconds.toFixed(2)) }s`

// One block per meal size, worked out from its timeline in lib/appetite.js: each piece of food
// flies in a few pixels at a time, the mouth chomps open and shut, then a hop and sparkles.
const mealCss = ([size, { timeline }]) => {
  const scope = `.lt-pet.lt-meal-${ size }`
  const { bites, biteSeconds, chewStart, chompSeconds, chomps, yumAt, yumSeconds } = timeline

  const biteRules = bites.map((delay, index) => {
    const bite = `lt-bite ${ fixed(biteSeconds) } step-end ${ fixed(delay) } both`

    return `${ scope } .lt-bite-${ index } { animation: ${ bite } }`
  })

  // The hero dog holds its bone from the moment the first one lands until the happy beat.
  const landed = biteSeconds * 0.8
  const held = `lt-show ${ fixed((yumAt - landed) * 2) } step-end ${ fixed(landed) } forwards`
  const chomp = `lt-show ${ fixed(chompSeconds) } step-end ${ fixed(chewStart) } ${ chomps }`
  const chew = `lt-breathe ${ fixed(chompSeconds) } step-end ${ fixed(chewStart) } ${ chomps }`
  const hop = `lt-yum-hop ${ fixed(yumSeconds * 0.7) } step-end ${ fixed(yumAt) } 1`
  const chin = `lt-appear 0.2s step-end ${ fixed(chewStart + 0.3) } both`
  const yum = `lt-appear 0.2s step-end ${ fixed(yumAt) } both`

  return [
    ...biteRules,
    `${ scope } .lt-held { animation: ${ held } }`,
    `${ scope } .lt-chomp { animation: ${ chomp } }`,
    `${ scope } .lt-upper { animation: ${ chew } }`,
    `${ scope } .lt-root { animation: ${ hop } }`,
    `${ scope } .lt-chin-crumb { animation: ${ chin } }`,
    `${ scope } .lt-yum { animation: ${ yum } }`
  ].join('\n')
}

const FEEDING = Object.entries(MEALS).map(mealCss).join('\n')

// Every looping part starts at a different point per pet, so a herd never moves in step.
const STAGGER = `
.lt-pet :is(.lt-upper, .lt-blink-open, .lt-blink-shut, .lt-wag, .lt-wobble) {
  animation-delay: var(--lt-delay)
}
`

const CALM = `
@media (prefers-reduced-motion: reduce) {
  .lt-pet, .lt-pet * { animation: none !important }
}
`

export const PET_CSS = [
  KEYFRAMES,
  IDLE,
  MOODS,
  CONDITIONS,
  STATES,
  FEEDING,
  STAGGER,
  CALM
]
  .join('\n')
  .replace(/\n\s*\n/g, '\n')
  .trim()
