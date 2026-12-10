import { getBase64Decoder } from '@solana/kit'

// Jupiter swap instruction data for tests, in the layouts of Jupiter's IDL. Not real routes.

const DISCRIMINATORS = {
  shared: [0xd1, 0x98, 0x53, 0x93, 0x7c, 0xfe, 0xd8, 0xe9],
  route: [0xbb, 0x64, 0xfa, 0xcc, 0x31, 0xc4, 0xaf, 0x14]
}

// One route plan step of filler bytes after the arguments, as a real answer has
const ROUTE_PLAN = [1, 0, 0, 0, 17, 0, 100, 0, 1]

export const swapBytesOf = ({
  kind = 'shared',
  inAmount,
  quotedOutAmount,
  slippageBps = 100,
  platformFeeBps = 0,
  positiveSlippageBps = 0,
  discriminator = DISCRIMINATORS[kind]
}) => {
  const id = kind === 'shared' ? [4] : []
  const args = new Uint8Array(22)
  const view = new DataView(args.buffer)

  view.setBigUint64(0, BigInt(inAmount), true)
  view.setBigUint64(8, BigInt(quotedOutAmount), true)
  view.setUint16(16, slippageBps, true)
  view.setUint16(18, platformFeeBps, true)
  view.setUint16(20, positiveSlippageBps, true)

  return new Uint8Array([...discriminator, ...id, ...args, ...ROUTE_PLAN])
}

export const swapDataOf = (input) => getBase64Decoder().decode(swapBytesOf(input))
