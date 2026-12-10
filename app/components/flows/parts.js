import { solscanTx } from '@/app/components/flows/post'

// Small pieces the money screens share. Plain on purpose: the look is set by the screens around
// them.

export const tidy = (text) => {
  const number = Number(text)
  if (!Number.isFinite(number)) return text

  return number.toLocaleString('en-US', { maximumFractionDigits: number < 1 ? 6 : 4 })
}

export const Line = ({ label, children, strong = false }) => (
  <li className='flex items-baseline justify-between gap-3 py-1.5'>
    <span className='text-sm' style={{ color: 'var(--ink-soft)' }}>{label}</span>
    <span className={`text-right ${ strong ? 'text-base font-black' : 'text-sm font-bold' }`}>
      {children}
    </span>
  </li>
)

export const Hint = ({ children }) => (
  <span className='block text-xs font-bold' style={{ color: 'var(--muted)' }}>
    {children}
  </span>
)

export const Warnings = ({ warnings }) => warnings.map((warning) => (
  <p
    key={warning}
    className='rounded-xl border-2 px-3 py-2 text-sm font-bold'
    style={{ borderColor: 'var(--watch)', background: 'var(--watch-soft)' }}
  >
    {warning}
  </p>
))

export const Note = ({ tone, children }) => (
  <p
    role='status'
    className='rounded-xl border-2 px-3 py-2 text-sm font-bold'
    style={{ borderColor: `var(--${ tone })`, background: `var(--${ tone }-soft)` }}
  >
    {children}
  </p>
)

export const SolscanLink = ({ signature }) => (
  <a href={solscanTx(signature)} target='_blank' rel='noreferrer' className='toy-link'>
    See it on Solscan
  </a>
)
