import { lookOf, STUDY_MOODS, SUBJECTS } from '@/app/lab/styles/components/subjects'

// One option's sheet: every pet in every mood at 56 and 96 px, and happy at 200 px, on a light
// and on a dark background.

const THEMES = {
  light: { background: '#f6f3ee', card: '#ffffff', ink: '#221d29', muted: '#7a7385' },
  dark: { background: '#16131c', card: '#221e2a', ink: '#ece8f3', muted: '#a49cb3' }
}

const Small = ({ children, theme }) => (
  <span className='text-center text-xs leading-tight' style={{ color: theme.muted }}>
    {children}
  </span>
)

const SubjectRow = ({ subject, Pet, theme }) => (
  <div className='flex items-end gap-4'>
    <span className='w-12 self-center text-sm font-semibold'>{subject.id}</span>
    <div className='flex flex-col items-center gap-1'>
      <div className='flex items-end'>
        {STUDY_MOODS.map((mood) => <Pet key={mood} look={lookOf(subject, mood)} size={56} />)}
      </div>
      <Small theme={theme}>56 px</Small>
    </div>
    {STUDY_MOODS.map((mood) => (
      <div key={mood} className='flex flex-col items-center gap-1'>
        <Pet look={lookOf(subject, mood)} size={96} />
        <Small theme={theme}>{mood}</Small>
      </div>
    ))}
    <Pet look={lookOf(subject, 'happy')} size={200} />
  </div>
)

const Panel = ({ Pet, theme }) => (
  <div
    className='flex flex-col gap-2 rounded-3xl p-5'
    style={{ background: theme.card, color: theme.ink }}
  >
    {SUBJECTS.map((subject) => (
      <SubjectRow key={subject.id} subject={subject} Pet={Pet} theme={theme} />
    ))}
  </div>
)

/**
 * @param {Object} props
 * @param {string} props.id Screenshot name
 * @param {string} props.title
 * @param {string} props.note
 * @param {Function} props.Pet The option's pet component
 */
export const OptionSheet = ({ id, title, note, Pet }) => (
  <section
    data-shot={id}
    className='flex flex-col gap-3 rounded-3xl p-5'
    style={{ background: THEMES.light.background }}
  >
    <header>
      <h2 className='text-xl font-black'>{title}</h2>
      <p className='text-sm' style={{ color: THEMES.light.muted }}>{note}</p>
    </header>
    <Panel Pet={Pet} theme={THEMES.light} />
    <div className='rounded-3xl p-3' style={{ background: THEMES.dark.background }}>
      <Panel Pet={Pet} theme={THEMES.dark} />
    </div>
  </section>
)

/**
 * Every option, and the current look, side by side at 96 and 200 px.
 * @param {{ options: { label: string, Pet: Function }[] }} props
 */
export const Compare = ({ options }) => (
  <section
    data-shot='compare'
    className='flex flex-col gap-2 rounded-3xl p-5'
    style={{ background: THEMES.light.card }}
  >
    {options.map(({ label, Pet }) => (
      <div key={label} className='flex items-end gap-3'>
        <span className='w-16 self-center text-2xl font-black'>{label}</span>
        {SUBJECTS.map((subject) => (
          <Pet key={subject.id} look={lookOf(subject, 'happy')} size={96} />
        ))}
        <Pet look={lookOf(SUBJECTS[0], 'happy')} size={200} />
        <Pet look={lookOf(SUBJECTS[1], 'sad')} size={200} />
        <div className='rounded-2xl p-2' style={{ background: THEMES.dark.background }}>
          <Pet look={lookOf(SUBJECTS[4], 'hungry')} size={200} />
        </div>
      </div>
    ))}
  </section>
)
