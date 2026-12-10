'use client'

import { useState } from 'react'
import { ShareSheet } from '@/app/components/share/ShareSheet'
import { SAMPLE_CARDS } from '@/app/lib/share/samples'

// The share sheet on any sample card. It opens on the habitat with a made-up wallet, which shows
// the choice to show a wallet.

// A habitat card goes in with no wallet: the sheet offers the sample's wallet as a choice.
const sheetPropsOf = ({ card }) => {
  if (card.kind !== 'habitat' || !card.wallet) return { card, wallet: null }

  return { card: { ...card, wallet: null }, wallet: card.wallet }
}

const WALLET_SAMPLE = SAMPLE_CARDS.findIndex(({ card }) => card.wallet)

export const ShareLabSheet = () => {
  const [index, setIndex] = useState(WALLET_SAMPLE)
  const { card, wallet } = sheetPropsOf(SAMPLE_CARDS[index])

  return (
    <div className='flex flex-col gap-3'>
      <label className='flex flex-col gap-1 text-sm font-extrabold'>
        Card
        <select
          className='toy-input'
          value={index}
          onChange={(event) => setIndex(Number(event.target.value))}
        >
          {SAMPLE_CARDS.map((sample, each) => (
            <option key={sample.label} value={each}>{sample.label}</option>
          ))}
        </select>
      </label>
      <ShareSheet card={card} wallet={wallet} />
    </div>
  )
}
