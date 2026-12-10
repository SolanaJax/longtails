// The tip on the end card of a walk that got no treat, picked by what the player did. Measured on
// random days: a person who knows where to jump presses about once per planned jump (0.6 to 1.5
// times), and mashing at 3 taps a second or more is 2 to 20 times.
const MASHED_FROM = 2
const IDLE_BELOW = 0.5

const thornWordsOf = (hits) => `${ hits } ${ hits === 1 ? 'thorn' : 'thorns' }`

const TIPS = [
  {
    isMatch: ({ presses, planPresses }) => presses >= planPresses * MASHED_FROM,
    tipOf: ({ thornHits }) => {
      const thorns = thornHits > 0 ? ` You hit ${ thornWordsOf(thornHits) }.` : ''

      return `Tap once per jump. Mashing empties your jumps.${ thorns }`
    }
  },
  {
    isMatch: ({ thornHits }) => thornHits > 0,
    tipOf: ({ thornHits }) => `You hit ${ thornWordsOf(thornHits) }. Each one costs a treat.`
  },
  {
    isMatch: ({ presses, planPresses }) => presses < planPresses * IDLE_BELOW,
    tipOf: () => 'Tap to jump. The treats sit up on the jumps.'
  },
  {
    isMatch: () => true,
    tipOf: () => 'Treats sit up high. Hold to jump higher, and try the springs.'
  }
]

/**
 * The tip for a walk with no treat.
 * @param {{ presses: number, planPresses: number, thornHits: number }} walk `presses` the player
 *   made, `planPresses` the level's plan has, `thornHits` thorns the pet ran into
 * @returns {string}
 */
export const noTreatTipOf = (walk) => TIPS.find((row) => row.isMatch(walk)).tipOf(walk)
