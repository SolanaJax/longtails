'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { EXAMPLE_WALLET } from '@/app/lib/site'
import { play } from '@/app/lib/sound'
import { isSolanaAddress } from '@/app/lib/solana/address'

const EMPTY = 'Paste a wallet address first.'
const NAME_NOT_SUPPORTED = 'Names like toly.sol do not work yet. Paste the address instead.'
const NOT_AN_ADDRESS = 'That does not look like a Solana wallet address. It is 32 to 44 ' +
  'letters and numbers.'

const PROBLEMS = [
  { problem: EMPTY, isMatch: (text) => text === '' },
  { problem: NAME_NOT_SUPPORTED, isMatch: (text) => text.toLowerCase().endsWith('.sol') },
  { problem: NOT_AN_ADDRESS, isMatch: (text) => !isSolanaAddress(text) }
]

const SUBMIT_CLASS = 'toy-button !min-h-[52px] shrink-0'
const PRIMARY_SUBMIT_CLASS = `${ SUBMIT_CLASS } toy-button-primary`

export const problemOf = (text) => PROBLEMS.find((row) => row.isMatch(text))?.problem ?? null

// One field and one button, and under them a way in for someone with no address to paste. On
// the start page it only shows after a click, so the field takes the cursor; a page that shows
// it from the start passes `focus={ false }`. `onBack` adds a way back to where it was opened
// from. `quiet` makes the button plain, for a page whose main button is another one.
export const StartForm = ({ onBack, focus = true, quiet = false, example = false }) => {
  const router = useRouter()
  const [text, setText] = useState('')
  const [problem, setProblem] = useState(null)

  const submit = (event) => {
    event.preventDefault()

    const address = text.trim()
    const found = problemOf(address)
    setProblem(found)
    if (found) return play('nope')

    router.push(`/w/${ address }`)
  }

  return (
    <form onSubmit={submit} className='flex flex-col gap-2' noValidate>
      <div className='flex items-center justify-between gap-3 text-sm font-bold'>
        <label htmlFor='wallet' style={{ color: 'var(--ink-soft)' }}>
          Any Solana wallet. View only.
        </label>
        {onBack && (
          <button type='button' className='toy-link' onClick={onBack}>Back</button>
        )}
      </div>
      <div className='flex flex-col gap-3 sm:flex-row'>
        <input
          id='wallet'
          className='toy-input w-full min-w-0 font-mono text-sm sm:flex-1'
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder='Wallet address'
          autoFocus={focus}
          autoComplete='off'
          autoCapitalize='off'
          spellCheck={false}
          aria-invalid={Boolean(problem)}
          aria-describedby={problem ? 'wallet-problem' : undefined}
        />
        <button type='submit' className={quiet ? SUBMIT_CLASS : PRIMARY_SUBMIT_CLASS}>
          Show the pets
        </button>
      </div>
      {problem && (
        <p id='wallet-problem' className='text-sm font-bold' style={{ color: 'var(--bad)' }}>
          {problem}
        </p>
      )}
      {example && (
        <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
          No wallet yet?{' '}
          <Link href={`/w/${ EXAMPLE_WALLET }`} className='toy-link'>See an example wallet</Link>
        </p>
      )}
    </form>
  )
}
