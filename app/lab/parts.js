// Small layout pieces for the lab page.

export const LAB_THEME = {
  '--lab-bg': '#f6f3ee',
  '--lab-ink': '#221d29',
  '--lab-muted': '#7a7385',
  '--lab-card': '#ffffff',
  '--lab-line': '#e7e1d8',
  '--lab-accent': '#7142cf',
  '--lab-night': '#16131c',
  '--lab-night-card': '#221e2a',
  '--lab-night-ink': '#ece8f3',
  '--lab-night-line': '#342e3f'
}

export const Section = ({ id, title, note, children }) => (
  <section
    data-shot={id}
    className='flex flex-col gap-4 rounded-3xl p-6'
    style={{ background: 'var(--lab-card)', border: '1px solid var(--lab-line)' }}
  >
    <header className='flex flex-col gap-1'>
      <h2 className='text-lg font-bold'>{title}</h2>
      {note && <p className='text-sm' style={{ color: 'var(--lab-muted)' }}>{note}</p>}
    </header>
    {children}
  </section>
)

export const Caption = ({ children, night = false }) => (
  <span
    className='text-center text-xs leading-tight'
    style={{ color: night ? 'var(--lab-night-ink)' : 'var(--lab-muted)' }}
  >
    {children}
  </span>
)

export const Cell = ({ caption, night = false, children }) => (
  <figure className='flex flex-col items-center gap-1'>
    {children}
    {caption && <Caption night={night}>{caption}</Caption>}
  </figure>
)
