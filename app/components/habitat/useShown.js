'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'

// A calm first screen: the habitat's keys and lines show when they first mean something, and
// once shown they stay, per wallet scope, kept with the other UI flags in this browser.
//
//   treats   the Treats key, the Shop key and the "N more treats" line: from the first treat
//            earned (more treats than the wallet had when it was first seen here, or a second
//            day with a goal done)
//   goals    the Flame key, the goal ticks and the jar: from the first goal done
//   nextDay  the sample's "Next day": from the first goal done, or after a minute
//
// The treats a scope had before its first goal are kept too (`base`), so a sample that starts
// with a few treats only counts the ones earned.

const KEY_PREFIX = 'longtails:shown:'

const NEXT_DAY_AFTER_MS = 60_000

const EMPTY = '{}'

const listeners = new Set()

const subscribe = (listener) => {
  listeners.add(listener)

  return () => listeners.delete(listener)
}

const readRaw = (scope) => {
  try {
    return window.localStorage.getItem(`${ KEY_PREFIX }${ scope }`) ?? EMPTY
  } catch {
    return EMPTY
  }
}

const parse = (raw) => {
  try {
    const value = JSON.parse(raw)

    return { parts: value.parts ?? [], base: Number.isFinite(value.base) ? value.base : null }
  } catch {
    return { parts: [], base: null }
  }
}

const write = (scope, flags) => {
  try {
    window.localStorage.setItem(`${ KEY_PREFIX }${ scope }`, JSON.stringify(flags))
  } catch {
    // Private mode can refuse storage. Then the parts show by what the game says each time.
  }

  listeners.forEach((listener) => listener())
}

const noneOnServer = () => EMPTY

const partsOf = (scope) => (scope ? parse(readRaw(scope)).parts : [])

// True once a minute has passed since this page opened.
const useMinutePassed = () => {
  const [passed, setPassed] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setPassed(true), NEXT_DAY_AFTER_MS)

    return () => window.clearTimeout(timer)
  }, [])

  return passed
}

const isGoalDone = (game) => (game.flame?.days ?? 0) > 0 || (game.goals?.done ?? 0) > 0

const wantsOf = ({ game, base, minute }) => {
  const goalDone = isGoalDone(game)

  // A scope seen before these flags existed has its treats as the base: from its second day of
  // goals it has surely earned some.
  const earned = goalDone && ((base !== null && game.treats > base) || (game.flame?.days ?? 0) >= 2)

  return { treats: earned, goals: goalDone, nextDay: goalDone || minute }
}

/**
 * Which parts of the habitat's top have earned their place. `isShown(part)` stays true once
 * true. `isNew(part)` is true for a part that was not shown when this page opened, so it can
 * arrive with a small pop.
 * @param {string|null} scope 'demo' or a wallet address
 * @param {Object} game from useGame
 * @returns {{ isShown: (part: string) => boolean, isNew: (part: string) => boolean }}
 */
export const useShown = (scope, game) => {
  const raw = useSyncExternalStore(subscribe, () => (scope ? readRaw(scope) : EMPTY), noneOnServer)
  const flags = parse(raw)
  const [atOpen] = useState(() => (typeof window === 'undefined' ? [] : partsOf(scope)))
  const minute = useMinutePassed()
  const ready = Boolean(scope && game.ready)
  const wants = ready ? wantsOf({ game, base: flags.base, minute }) : {}
  const isNewlyWanted = (part) => wants[part] && !flags.parts.includes(part)
  const toAdd = Object.keys(wants).filter(isNewlyWanted).join(',')
  const treats = game.treats

  // Until the first goal the base follows the treats: the sample's starting treats can land a
  // moment after the book reads as ready, and none of those are earned.
  const baseFollows = ready && !isGoalDone(game)
  const needsBase = ready && (flags.base === null || (baseFollows && flags.base !== treats))

  useEffect(() => {
    if (!toAdd && !needsBase) return

    const current = parse(readRaw(scope))
    const parts = [...new Set([...current.parts, ...(toAdd ? toAdd.split(',') : [])])]
    const base = baseFollows ? treats : (current.base ?? treats)
    write(scope, { parts, base })
  }, [scope, toAdd, needsBase, baseFollows, treats])

  const isShown = (part) => flags.parts.includes(part) || Boolean(wants[part])
  const isNew = (part) => isShown(part) && !atOpen.includes(part)

  return { isShown, isNew }
}
