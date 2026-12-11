/*
 * Solana for Longtails: server-side transaction builders. The browser only signs and sends.
 *
 * Server (route handlers only). This file imports 'server-only', so a client component that
 * imports it fails the build. That keeps HELIUS_RPC_KEY and JUPITER_API_KEY off the browser.
 *
 *   // app/api/sell/route.js
 *   import { buildSellTransaction, isPlainError } from '@/app/lib/solana'
 *
 *   export const POST = async (request) => {
 *     const { owner, mint, fraction } = await request.json()
 *
 *     try {
 *       return Response.json(await buildSellTransaction({ owner, mint, fraction }))
 *     } catch (error) {
 *       const message = isPlainError(error) ? error.message : 'Something went wrong. Try again.'
 *       return Response.json({ error: message }, { status: 400 })
 *     }
 *   }
 *
 *   Feeding works the same with buildFeedTransaction({ owner, mint, usdCents }): it buys the
 *   token with the owner's USDC.
 *
 *   Lay to rest works the same with buildLayToRestTransaction({ owner, holdings }). Burning is
 *   final, so the route looks up the wallet's ghosts itself (deadHoldingsOf), keeps only the
 *   ones burnProofProblemOf() accepts, and passes each with valueUsd: checkedValueOf(ghost).
 *   It never trusts holdings sent by the browser.
 *
 *   After the wallet sends, checkSignatures({ signatures, lastValidBlockHeight }) says whether
 *   each one is confirmed, failed, still pending, or expired (it never showed up and most likely
 *   never will).
 *   Before signing, the browser checks the bytes with '@/app/lib/solana/inspect'.
 *
 * Browser. Wrap the client tree once, then use the hook in any client component:
 *
 *   // app/providers.js ('use client')
 *   import { WalletProvider } from '@/app/lib/solana/wallet'
 *   <WalletProvider appName='Longtails' appIcon='favicon.ico'>{children}</WalletProvider>
 *
 *   // a sell button ('use client')
 *   import { useWallet } from '@/app/lib/solana/wallet'
 *
 *   const { wallets, account, connect, signAndSend } = useWallet()
 *   // not connected yet: one button per wallet, onClick={() => connect(wallet.name)}
 *   const onSell = async () => {
 *     const response = await fetch('/api/sell', {
 *       method: 'POST',
 *       body: JSON.stringify({ owner: account.address, mint, fraction: 0.5 })
 *     })
 *     const { transaction, quote, error } = await response.json()
 *     // show quote.inUiAmount, quote.outUiAmount, quote.minimumReceivedUi, quote.priceImpactPct
 *     const signature = await signAndSend(transaction)
 *   }
 *
 *   Lay to rest returns { transactions: [{ transaction, holdings, rentLamports }], skipped,
 *   rentSol }. Send one transaction per tap: Mobile Wallet Adapter opens the wallet app once
 *   per transaction and needs a fresh tap each time. List `skipped` with its plain reasons.
 *
 * Address helpers for the browser: import { isSolanaAddress, shortAddress } from
 * '@/app/lib/solana/address' (this file is server-only, that one is safe everywhere).
 *
 * Transactions use a recent blockhash and expire after about a minute. The browser offers them
 * for QUOTE_LIFETIME_MS only, then builds again.
 */
import 'server-only'

export { buildSellTransaction } from '@/app/lib/solana/sell'
export { buildFeedTransaction } from '@/app/lib/solana/feed'
export { buildLayToRestTransaction, emptyPlanOf } from '@/app/lib/solana/layToRest'
export { burnProofProblemOf, checkedValueOf } from '@/app/lib/solana/ghostProof'
export { checkSignatures } from '@/app/lib/solana/status'
export { isPlainError } from '@/app/lib/solana/errors'
export { isSolanaAddress, shortAddress } from '@/app/lib/solana/address'
export { getRpc } from '@/app/lib/solana/rpc'
