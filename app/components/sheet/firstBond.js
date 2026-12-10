// The first bond a player ever earns says what bond is, once, by its "+N bond".

const SAID_KEY = 'longtails:bond-said'

export const BOND_MEANS = 'Bond grows your pet. New looks ahead.'

/**
 * True for the first bond ever earned in this browser, then never again. Call it where the gain
 * happens (a tap), not while drawing.
 * @param {number} gain the bond just earned
 * @returns {boolean}
 */
export const isFirstBond = (gain) => {
  if (!(gain > 0)) return false

  try {
    if (window.localStorage.getItem(SAID_KEY)) return false

    window.localStorage.setItem(SAID_KEY, String(Date.now()))

    return true
  } catch {
    return false
  }
}
