// Kept apart from logoPixels.js so the browser can check a logo picture without loading sharp.

const isRow = (row, size) => typeof row === 'string' && row.length === size

/**
 * Whether a value is a usable logo picture, for data that came over the network.
 * @param {unknown} pixels
 */
export const isLogoPixels = (pixels) => {
  const { size, colours, rows } = pixels ?? {}
  if (!Number.isInteger(size) || size < 4 || size > 32) return false
  if (!Array.isArray(colours) || !Array.isArray(rows) || rows.length !== size) return false

  const isHex = (colour) => /^#[0-9a-f]{6}$/i.test(colour)

  return colours.every(isHex) && rows.every((row) => isRow(row, size))
}
