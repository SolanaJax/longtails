'use client'

// While a pet's check-up question waits, anything on its sheet that says what is wrong is not
// there at all: a box with its label and this line stands in its place. Blur is not enough, the
// text would still be in the page. Answering brings every veiled part back at once.

export const VEIL_LINE = 'Answer its check-up question first.'

const VEILED_CLASS = 'flex flex-col rounded-2xl border-2 border-dashed px-3 py-2'

/**
 * @param {{ on: boolean, label: string, className?: string, children: any }} props
 */
export const Veil = ({ on, label, className = '', children }) => {
  if (!on) return children

  return (
    <div className={`${ VEILED_CLASS } ${ className }`} style={{ borderColor: 'var(--line)' }}>
      <span
        className='text-[11px] font-extrabold uppercase tracking-wide'
        style={{ color: 'var(--muted)' }}
      >
        {label}
      </span>
      <span className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>{VEIL_LINE}</span>
    </div>
  )
}
