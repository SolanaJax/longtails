const FNV_OFFSET = 2166136261
const FNV_PRIME = 16777619

// FNV-1a over the address: the same address always gives the same unsigned 32-bit number.
export const seedOf = (address) => {
  const text = String(address ?? '')
  let hash = FNV_OFFSET

  for (const char of text) {
    hash ^= char.codePointAt(0)
    hash = Math.imul(hash, FNV_PRIME)
  }

  return hash >>> 0
}
