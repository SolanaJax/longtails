'use client'

import { useSyncExternalStore } from 'react'
import { WON_THINGS } from '@/app/lib/game/things'

// What this browser remembers about the shop, per wallet scope:
//
//   shopSeen  the things the player has seen in the shop while the treats paid for them. The
//             Shop key's dot means a thing to buy that is not in this list yet, so it does not
//             stay up all day for a thing the player already passed on.
//   bought    the things bought (or won) today, by the game's clock, for their "new" sparkle
//             in the habitat. A new day starts the list again.
//   won       the won things (the sundial) the habitat has already shown arriving.

const PREFIX = 'longtails:'

const listeners = new Set()

const subscribe = (listener) => {
  listeners.add(listener)

  return () => listeners.delete(listener)
}

const readRaw = (key) => {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

const parse = (raw, fallback) => {
  try {
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

const write = (key, value) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Private mode can refuse storage. Then the dot and the sparkle go by this visit only.
  }

  listeners.forEach((listener) => listener())
}

const noneOnServer = () => null

const useStored = (key) => useSyncExternalStore(subscribe, () => readRaw(key), noneOnServer)

export const isNewBuy = (item) => item.canBuy && !item.owned

const keyOf = (item) => item.key

/**
 * @param {string} scope The wallet, or 'demo'
 * @param {Object[]} [shop] game.things.shop
 * @returns {{ hasNew: boolean, markSeen: () => void }} hasNew: a thing to buy not seen yet;
 *   markSeen: call as the shop opens
 */
export const useShopSeen = (scope, shop = []) => {
  const key = `${ PREFIX }shopSeen:${ scope }`
  const seen = new Set(parse(useStored(key), []))
  const buyable = shop.filter(isNewBuy).map(keyOf)
  const isUnseen = (thing) => !seen.has(thing)

  const markSeen = () => {
    if (!buyable.some(isUnseen)) return

    write(key, [...seen, ...buyable.filter(isUnseen)])
  }

  return { hasNew: buyable.some(isUnseen), markSeen }
}

const NONE_BOUGHT = { day: null, keys: [] }

/**
 * @param {string} scope The wallet, or 'demo'
 * @param {number|null} today The game's day number (whole days since 1970), null until known
 * @returns {{ newToday: string[], markBought: (keys: string[]) => void }}
 */
export const useBoughtToday = (scope, today) => {
  const key = `${ PREFIX }bought:${ scope }`
  const bought = parse(useStored(key), NONE_BOUGHT)
  const isToday = today !== null && bought.day === today
  const newToday = isToday ? bought.keys : []

  const markBought = (keys) => {
    if (today === null) return

    write(key, { day: today, keys: [...newToday, ...keys] })
  }

  return { newToday, markBought }
}

const isWon = (key) => WON_THINGS.some((thing) => thing.key === key)

/**
 * Things won away from the shop (the sundial, from the second ladder) that the habitat has not
 * shown arriving yet, so it can drop them in as the school closes.
 * @param {string} scope The wallet, or 'demo'
 * @param {string[]} owned game.things.owned
 * @returns {{ arrived: string[], markShown: (keys: string[]) => void }}
 */
export const useWonThings = (scope, owned) => {
  const key = `${ PREFIX }wonShown:${ scope }`
  const shown = new Set(parse(useStored(key), []))
  const isUnshown = (thing) => !shown.has(thing)
  const arrived = owned.filter(isWon).filter(isUnshown)

  const markShown = (keys) => {
    if (keys.length === 0) return

    write(key, [...shown, ...keys])
  }

  return { arrived, markShown }
}
