import { artOf } from '@/app/components/pet/pixel/grid'
import { gridPixelOf, SCENE } from '@/app/components/pet/pixel/scale'

// The world around the pets is drawn on the same grid as the pets in it, with the art's own
// gridPixelOf, so pixel sizes never mix in one picture.

export { gridPixelOf }

// The box size that fits the pet's 28 grid pixels exactly, with no air around it.
export const tightSizeOf = (px) => SCENE * px

/**
 * The CSS custom property every pixel piece of a scene reads its grid size from.
 * @param {number} px
 */
export const pixelVars = (px) => ({ '--px': `${ px }px` })

export { artOf }

// How many cells wide and high some rows of pixel art are.
export const sizeOfRows = (rows) => ({
  width: Math.max(...rows.map((row) => row.length)),
  height: rows.length
})
