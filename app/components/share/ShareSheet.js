'use client'

import Image from 'next/image'
import { useState, useSyncExternalStore } from 'react'
import { IMAGE_SIZE, postTextOf, shareUrlOf, xIntentOf } from '@/app/lib/share/links'
import { codeOf } from '@/app/lib/share/payload'
import { play } from '@/app/lib/sound'
import { shortAddress } from '@/app/lib/solana/address'

// What a screen shows to share a card: the picture that will show on X, and the ways to send
// it. No tracking: nothing is sent anywhere until the player taps a button, and X only opens
// from the player's own tap.

const COPIED_MS = 2500

const noChange = () => () => {}

const originNow = () => window.location.origin

const noOrigin = () => ''

const canShareNow = () => typeof navigator.share === 'function'

const cannotShare = () => false

const imagePathOf = (code) => `/s/${ code }/opengraph-image`

const fileNameOf = (card) => `longtails-${ card.kind }.png`

const imageBlobOf = async (code) => {
  const response = await fetch(imagePathOf(code))
  if (!response.ok) throw new Error('image')

  return response.blob()
}

const download = (blob, name) => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// The phone's own share menu, with the picture when the phone takes files.
const shareWithPhone = async ({ card, code, url, text }) => {
  const blob = await imageBlobOf(code).catch(() => null)
  const file = blob && new File([blob], fileNameOf(card), { type: 'image/png' })
  const withFile = file && navigator.canShare?.({ files: [file] })
  const data = withFile ? { text, url, files: [file] } : { text, url }

  await navigator.share(data).catch(() => null)
}

const useFlash = () => {
  const [flash, setFlash] = useState(null)

  const show = (word) => {
    setFlash(word)
    setTimeout(() => setFlash(null), COPIED_MS)
  }

  return [flash, show]
}

const WalletChoice = ({ wallet, checked, onChange }) => (
  <label
    className='flex items-start gap-3 rounded-2xl border-2 p-3'
    style={{ borderColor: 'var(--line)' }}
  >
    <input
      type='checkbox'
      className='mt-1 size-5 shrink-0'
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
    />
    <span className='flex flex-col gap-0.5'>
      <span className='text-sm font-extrabold'>Let friends visit my pets</span>
      <span className='text-xs font-bold' style={{ color: 'var(--bad)' }}>
        This shows your wallet address: {shortAddress(wallet)}
      </span>
    </span>
  </label>
)

/**
 * Share a card: its picture, "Post on X", "Copy link", "Save image", and the phone's share menu
 * where there is one.
 * @param {Object} props
 * @param {Object} props.card A card (lib/share/kinds.js), with no wallet in it
 * @param {string|null} [props.wallet] For a habitat card only: the wallet the player may choose
 *   to show. Off until they tick it
 */
export const ShareSheet = ({ card, wallet = null }) => {
  const [showWallet, setShowWallet] = useState(false)
  const [flash, showFlash] = useFlash()
  const origin = useSyncExternalStore(noChange, originNow, noOrigin)
  const canShare = useSyncExternalStore(noChange, canShareNow, cannotShare)

  const offersWallet = card?.kind === 'habitat' && Boolean(wallet)
  const shown = offersWallet && showWallet ? { ...card, wallet } : card
  const code = codeOf(shown)
  if (!code) return null

  const url = shareUrlOf(shown, origin)
  const intent = xIntentOf(shown, origin)
  const text = postTextOf(shown)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      play('pickup')
      showFlash('Link copied')
    } catch {
      window.prompt('Copy this link', url)
    }
  }

  const save = async () => {
    try {
      download(await imageBlobOf(code), fileNameOf(shown))
      showFlash('Image saved')
    } catch {
      showFlash('Could not save the image. Try again.')
    }
  }

  return (
    <div className='flex flex-col gap-3'>
      <Image
        src={imagePathOf(code)}
        alt='The picture friends will see'
        width={IMAGE_SIZE.width}
        height={IMAGE_SIZE.height}
        unoptimized
        className='h-auto w-full rounded-2xl border-2'
        style={{ borderColor: 'var(--edge)' }}
      />
      {offersWallet && (
        <WalletChoice wallet={wallet} checked={showWallet} onChange={setShowWallet} />
      )}
      <div className='grid grid-cols-1 gap-2 sm:grid-cols-3'>
        <a
          href={intent}
          target='_blank'
          rel='noopener noreferrer'
          className='toy-button toy-button-primary'
        >
          Post on X
        </a>
        <button type='button' className='toy-button' onClick={copy}>Copy link</button>
        <button type='button' className='toy-button' onClick={save}>Save image</button>
      </div>
      {canShare && (
        <button
          type='button'
          className='toy-button'
          onClick={() => shareWithPhone({ card: shown, code, url, text })}
        >
          More ways to share
        </button>
      )}
      <p role='status' className='min-h-5 text-center text-sm font-bold'>{flash}</p>
    </div>
  )
}
