const PUBLIC_RPC_URL = 'https://api.mainnet-beta.solana.com'
const HELIUS_RPC_URL = 'https://mainnet.helius-rpc.com'

/**
 * The Solana RPC the server talks to. Only the Helius key is a setting: with a key it is Helius,
 * without one the public RPC, which is slower and has low limits. The URL then holds the key,
 * so it is read here on the server and never returned.
 */
export const rpcUrl = () => {
  const key = process.env.HELIUS_RPC_KEY?.trim()

  return key
    ? `${ HELIUS_RPC_URL }/?api-key=${ encodeURIComponent(key) }`
    : PUBLIC_RPC_URL
}
