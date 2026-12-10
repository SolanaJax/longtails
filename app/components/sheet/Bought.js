'use client'

import { useEffect, useState } from 'react'
import { Fold } from '@/app/components/sheet/Fold'
import { agoText } from '@/app/lib/ago'
import { BOUGHT_NOTE, boughtViewOf } from '@/app/lib/bought'

// One answer per wallet, kept as long as the server keeps it, so opening pet after pet asks
// once. A failed answer is kept too: the section is simply not there.
const KEEP_MS = 10 * 60_000

const answers = new Map()

const readAnswer = async (response) => (response.ok ? response.json() : null)

const loadBought = (wallet) => {
  const kept = answers.get(wallet)
  if (kept && Date.now() - kept.at < KEEP_MS) return kept.answer

  const answer = fetch(`/api/bought/${ wallet }`)
    .then(readAnswer)
    .catch(() => null)

  answers.set(wallet, { at: Date.now(), answer })

  return answer
}

// Asked when the first pet sheet opens, never with the habitat itself.
const useBought = (wallet) => {
  const [loaded, setLoaded] = useState(null)

  useEffect(() => {
    if (!wallet) return

    let live = true
    loadBought(wallet).then((answer) => {
      if (live) setLoaded({ wallet, answer })
    })

    return () => {
      live = false
    }
  }, [wallet])

  return loaded?.wallet === wallet ? loaded.answer : null
}

const SourceCall = ({ source, now }) => (
  <span className='flex flex-col gap-0.5 text-xs' style={{ color: 'var(--muted)' }}>
    <code
      className='break-words rounded-lg px-2 py-1 font-mono text-[11px]'
      style={{ background: 'var(--paper-2)', color: 'var(--ink-soft)' }}
    >
      GET {source.endpoint}
    </code>
    <span>Fetched {agoText(source.fetchedAt, now) ?? 'recently'}</span>
  </span>
)

/**
 * "How it was bought": how the wallet on screen bought this coin on exchanges, from CoinGecko's
 * wallet PnL call. Nothing shows until the answer is in, and nothing at all when the wallet never
 * bought it there (boughtViewOf). `wallet` is null where there is no real wallet: the sample,
 * the popular coins and the token page.
 * @param {{ wallet: string|null, owner: boolean, state: Object, cantSell: Object|null,
 *   priceUsd: number|null, now: number, open: boolean, onToggle: () => void }} props
 */
export const BoughtFold = ({ wallet, owner, state, cantSell, priceUsd, now, open, onToggle }) => {
  const answer = useBought(wallet)
  const [showData, setShowData] = useState(false)
  const view = boughtViewOf({ rows: answer?.tokens ?? null, state, cantSell, priceUsd, owner })
  if (!view) return null

  return (
    <Fold title='How it was bought' summary={view.stamp} open={open} onToggle={onToggle}>
      <section aria-label='How it was bought' className='flex flex-col gap-1 px-5'>
        {view.lines.map((line) => (
          <p key={line} className='text-sm font-bold'>{line}</p>
        ))}
        <p className='text-xs' style={{ color: 'var(--muted)' }}>{BOUGHT_NOTE}</p>
        <label className='mt-1 flex cursor-pointer items-center gap-2 self-start text-sm font-bold'>
          <input
            type='checkbox'
            className='h-5 w-5'
            style={{ accentColor: 'var(--accent)' }}
            checked={showData}
            onChange={(event) => setShowData(event.target.checked)}
          />
          Show the data
        </label>
        {showData && answer.source && <SourceCall source={answer.source} now={now} />}
      </section>
    </Fold>
  )
}
