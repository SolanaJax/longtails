'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react'
import {
  getBase58Decoder,
  getBase64Encoder,
  getCompiledTransactionMessageDecoder,
  getTransactionDecoder
} from '@solana/kit'
import { getWallets } from '@wallet-standard/app'
import { CHAIN, WALLET_NOT_ASKED } from '@/app/lib/solana/constants'

const FEATURES = {
  connect: 'standard:connect',
  disconnect: 'standard:disconnect',
  events: 'standard:events',
  signAndSend: 'solana:signAndSendTransaction'
}

const LAST_WALLET_KEY = 'longtails:last-wallet'

const WalletContext = createContext(null)

const isUsableWallet = (wallet) => Boolean(wallet.features[FEATURES.connect]) &&
  Boolean(wallet.features[FEATURES.signAndSend]) &&
  wallet.chains.includes(CHAIN)

const isMainnetAccount = (account) => !account.chains?.length || account.chains.includes(CHAIN)

const pickAccount = (accounts) => accounts.find(isMainnetAccount) || null

const walletNamed = (wallets, name) => wallets.find((item) => item.name === name)

// Thrown before the wallet is asked anything, so the page knows nothing was sent.
const notAskedError = (message) => Object.assign(new Error(message), { code: WALLET_NOT_ASKED })

const isAndroid = () => /android/i.test(navigator.userAgent)

let mobileWalletRegistered = false

// Mobile Wallet Adapter only works in Chrome on Android, over HTTPS or on
// localhost, so the package is loaded there and nowhere else. It shows up as one more Wallet
// Standard wallet. The icon must be relative to `uri`, which is how wallets show it.
const registerMobileWallet = async ({ appName, appIcon }) => {
  if (mobileWalletRegistered || !isAndroid() || !window.isSecureContext) return

  mobileWalletRegistered = true

  const {
    createDefaultAuthorizationCache,
    createDefaultChainSelector,
    createDefaultWalletNotFoundHandler,
    registerMwa
  } = await import('@solana-mobile/wallet-standard-mobile')

  registerMwa({
    appIdentity: { name: appName, uri: window.location.origin, icon: appIcon },
    authorizationCache: createDefaultAuthorizationCache(),
    chains: [CHAIN],
    chainSelector: createDefaultChainSelector(),
    onWalletNotFound: createDefaultWalletNotFoundHandler()
  })
}

const rememberWallet = (name) => {
  try {
    if (name) localStorage.setItem(LAST_WALLET_KEY, name)
    else localStorage.removeItem(LAST_WALLET_KEY)
  } catch {
    // Private mode can block storage. Reconnecting by hand still works.
  }
}

const lastWallet = () => {
  try {
    return localStorage.getItem(LAST_WALLET_KEY)
  } catch {
    return null
  }
}

const feePayerOf = (bytes) => {
  const { messageBytes } = getTransactionDecoder().decode(bytes)
  const message = getCompiledTransactionMessageDecoder().decode(messageBytes)

  return message.staticAccounts[0]
}

const toBytes = (base64) => getBase64Encoder().encode(base64)

const toSignature = ({ signature }) => getBase58Decoder().decode(signature)

const useRegisteredWallets = () => {
  const [wallets, setWallets] = useState([])

  useEffect(() => {
    const registry = getWallets()
    const refresh = () => setWallets(registry.get().filter(isUsableWallet))

    refresh()
    const offRegister = registry.on('register', refresh)
    const offUnregister = registry.on('unregister', refresh)

    return () => {
      offRegister()
      offUnregister()
    }
  }, [])

  return wallets
}

/**
 * Wallet Standard connection for the browser. Put it once near the top of the client tree.
 * @param {{ children: any, appName: string, appIcon?: string }} props appIcon is relative to
 *   the site origin and is shown by mobile wallets
 */
export const WalletProvider = ({ children, appName, appIcon = 'favicon.ico' }) => {
  const wallets = useRegisteredWallets()
  const [connection, setConnection] = useState(null)
  const [connecting, setConnecting] = useState(false)

  useEffect(() => {
    registerMobileWallet({ appName, appIcon })
  }, [appName, appIcon])

  // Reconnect without a prompt to the wallet used last time, when the wallet allows it.
  useEffect(() => {
    if (connection) return

    const wallet = walletNamed(wallets, lastWallet())
    if (!wallet) return

    let cancelled = false

    wallet.features[FEATURES.connect]
      .connect({ silent: true })
      .then(({ accounts }) => {
        const account = pickAccount(accounts)
        if (account && !cancelled) setConnection({ wallet, account })
      })
      .catch(() => rememberWallet(null))

    return () => {
      cancelled = true
    }
  }, [wallets, connection])

  // Follow account switches and disconnects made inside the wallet.
  useEffect(() => {
    const events = connection?.wallet.features[FEATURES.events]
    if (!events) return

    return events.on('change', ({ accounts }) => {
      if (!accounts) return

      const account = pickAccount(accounts)
      setConnection(account ? { wallet: connection.wallet, account } : null)
    })
  }, [connection])

  const connect = useCallback(async (walletName) => {
    const wallet = walletNamed(wallets, walletName)
    if (!wallet) throw new Error(`${ walletName } is not available in this browser.`)

    setConnecting(true)

    try {
      const { accounts } = await wallet.features[FEATURES.connect].connect()
      const account = pickAccount(accounts)

      setConnection(account ? { wallet, account } : null)
      if (account) rememberWallet(wallet.name)

      return account?.address || null
    } finally {
      setConnecting(false)
    }
  }, [wallets])

  const disconnect = useCallback(async () => {
    const wallet = connection?.wallet
    setConnection(null)
    rememberWallet(null)

    await wallet?.features[FEATURES.disconnect]?.disconnect()
  }, [connection])

  // Takes one base64 transaction from the server builders, or a list of them, and returns the
  // signature, or a list in the same order. Call it straight from a tap: Mobile Wallet Adapter
  // opens the wallet app once per transaction, and Chrome only allows that right after a tap.
  // So on phones, send one transaction per tap. Check the bytes with inspect.js first.
  const signAndSend = useCallback(async (transactions) => {
    if (!connection) throw notAskedError('Connect a wallet first, so nothing was sent.')

    const { wallet, account } = connection
    const list = Array.isArray(transactions) ? transactions : [transactions]
    const inputs = list.map((base64) => ({
      account,
      chain: CHAIN,
      transaction: toBytes(base64)
    }))

    const isForThisWallet = (input) => feePayerOf(input.transaction) === account.address
    if (!inputs.every(isForThisWallet)) {
      throw notAskedError('This was made for a different wallet, so nothing was sent. Please ' +
        'try again.')
    }

    const outputs = await wallet.features[FEATURES.signAndSend].signAndSendTransaction(...inputs)
    const signatures = outputs.map(toSignature)

    return Array.isArray(transactions)
      ? signatures
      : signatures[0]
  }, [connection])

  const value = useMemo(() => {
    const account = connection
      ? {
          address: connection.account.address,
          walletName: connection.wallet.name,
          walletIcon: connection.wallet.icon
        }
      : null

    return {
      wallets: wallets.map(({ name, icon }) => ({ name, icon })),
      account,
      connecting,
      connect,
      disconnect,
      signAndSend
    }
  }, [wallets, connection, connecting, connect, disconnect, signAndSend])

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>
}

/**
 * @returns {{ wallets: { name: string, icon: string }[],
 *   account: { address: string, walletName: string, walletIcon: string }|null,
 *   connecting: boolean, connect: (walletName: string) => Promise<string|null>,
 *   disconnect: () => Promise<void>,
 *   signAndSend: (transaction: string|string[]) => Promise<string|string[]> }}
 */
export const useWallet = () => {
  const context = useContext(WalletContext)
  if (!context) throw new Error('useWallet needs a WalletProvider above it.')

  return context
}
