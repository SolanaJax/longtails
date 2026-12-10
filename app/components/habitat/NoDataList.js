'use client'

import { useState } from 'react'
import { formatUsd } from '@/app/lib/format'

// The coins CoinGecko gave no answer for this load (habitat.noData, most valuable first), under
// the notes: a short address, what the wallet read said it is worth and the rules' line. Folded
// by default, as there can be up to 40 and they are not pets.

const valueTextOf = (valueUsd) => {
  return Number.isFinite(valueUsd) ? formatUsd(valueUsd) : 'Value not known'
}

const ROW_CLASS = 'flex flex-wrap items-baseline justify-between gap-x-3'

/**
 * @param {{ rows: Object[] }} props rows: habitat.noData, `{ mint, short, valueUsd, why }`
 */
export const NoDataList = ({ rows }) => {
  const [open, setOpen] = useState(false)
  if (rows.length === 0) return null

  return (
    <div className='flex flex-col gap-1'>
      <button
        type='button'
        className='self-start font-bold underline'
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? 'Hide them' : 'Show them'}
      </button>
      {open && (
        <ul aria-label='Coins with no data right now' className='flex flex-col gap-0.5'>
          {rows.map((row) => (
            <li key={row.mint} className={ROW_CLASS}>
              <span className='font-mono'>{row.short}</span>
              <span>{valueTextOf(row.valueUsd)}</span>
              <span>{row.why}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
