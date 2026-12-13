import { KEY_PREFIX, keyOf, parseBook } from '@/app/lib/care/book'
import { MEALS_PREFIX, mealsKeyOf, parseMealBook } from '@/app/lib/care/meals'
import { BASKET_PREFIX, basketKeyOf, parseBasket } from '@/app/lib/basket/basket'
import { GAME_PREFIX, gameKeyOf, parseGameBook } from '@/app/lib/game/book'

// Care books, meal books and game books in localStorage, with a memory fallback when storage
// is blocked (private mode, some embedded browsers). Snapshots are cached so React sees the
// same object until it changes.

const memory = new Map()
const cache = new Map()
const listeners = new Set()

// Keys whose last write did not reach storage (full or blocked). Their memory copy is newer than
// the stored one, so reads take it: reading the stored copy would hand the next act an older
// book, and its save would undo the act before it.
const unsaved = new Set()

const SHELVES = {
  care: { keyOf, parse: parseBook },
  meals: { keyOf: mealsKeyOf, parse: parseMealBook },
  game: { keyOf: gameKeyOf, parse: parseGameBook },
  basket: { keyOf: basketKeyOf, parse: parseBasket }
}

const PREFIXES = [KEY_PREFIX, MEALS_PREFIX, GAME_PREFIX, BASKET_PREFIX]

const readText = (key) => {
  if (unsaved.has(key)) return memory.get(key) ?? null

  try {
    const text = window.localStorage.getItem(key)
    if (text === null) memory.delete(key)
    else memory.set(key, text)

    return text
  } catch {
    return memory.get(key) ?? null
  }
}

const writeText = (key, text) => {
  memory.set(key, text)

  try {
    window.localStorage.setItem(key, text)
    unsaved.delete(key)
  } catch {
    // Full or blocked storage: the memory copy keeps this visit working.
    unsaved.add(key)
  }
}

const notify = () => listeners.forEach((listener) => listener())

const readShelf = (shelf, scope) => {
  const { keyOf: keyFor, parse } = SHELVES[shelf]
  const key = keyFor(scope)
  const text = readText(key)
  const cached = cache.get(key)
  if (cached && cached.text === text) return cached.book

  const book = parse(text)
  cache.set(key, { text, book })

  return book
}

const writeShelf = (shelf, scope, book) => {
  writeText(SHELVES[shelf].keyOf(scope), JSON.stringify(book))
  notify()
}

export const readBook = (scope) => readShelf('care', scope)

export const writeBook = (scope, book) => writeShelf('care', scope, book)

export const readMeals = (scope) => readShelf('meals', scope)

export const writeMeals = (scope, book) => writeShelf('meals', scope, book)

export const readGame = (scope) => readShelf('game', scope)

export const writeGame = (scope, book) => writeShelf('game', scope, book)

export const readBasket = (scope) => readShelf('basket', scope)

// The basket is one record, or null once stopped.
export const writeBasket = (scope, basket) => writeShelf('basket', scope, basket)

// Whether this scope has a game book saved at all, so the sample only starts once.
export const hasGame = (scope) => readText(gameKeyOf(scope)) !== null

const keysFor = (scope) => Object.values(SHELVES).map((shelf) => shelf.keyOf(scope))

export const hasUnsaved = (scope) => keysFor(scope).some((key) => unsaved.has(key))

export const retrySave = (scope) => {
  for (const key of keysFor(scope)) {
    if (unsaved.has(key)) writeText(key, memory.get(key))
  }

  notify()
}

// A null key means the whole storage was cleared.
const isOurKey = (key) => key === null || PREFIXES.some((prefix) => key.startsWith(prefix))

// Another tab saved: its copy is the newest now.
const onStorage = (event) => {
  if (!isOurKey(event.key)) return

  if (event.key === null) {
    unsaved.clear()
    memory.clear()
    cache.clear()
  } else {
    unsaved.delete(event.key)
    memory.delete(event.key)
  }

  notify()
}

// Other tabs (and the pop-out window) write too, so their changes show up here.
export const subscribe = (listener) => {
  listeners.add(listener)
  window.addEventListener('storage', onStorage)

  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('storage', onStorage)
  }
}
