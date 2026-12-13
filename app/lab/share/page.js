import Image from 'next/image'
import Link from 'next/link'
import { BadgeShelf } from '@/app/components/share/BadgeShelf'
import { FriendsLab } from '@/app/lab/share/FriendsLab'
import { ShareLabSheet } from '@/app/lab/share/ShareLabSheet'
import { newGameBook } from '@/app/lib/game/book'
import { gameViewOf } from '@/app/lib/game/view'
import { badgesOf } from '@/app/lib/share/badges'
import { IMAGE_SIZE, postTextOf } from '@/app/lib/share/links'
import { codeOf } from '@/app/lib/share/payload'
import { SAMPLE_CARDS } from '@/app/lib/share/samples'

export const metadata = {
  title: 'Share lab · Longtails',
  description: 'Every share card kind with sample data: its page, its image and its X post.',
  robots: { index: false }
}

// A made-up game a week in, on a fixed day: some badges earned, the rest on their way.
const LAB_NOW = Date.UTC(2026, 11, 9, 12)

// Badges the lab shows as just earned, tagged "New".
const LAB_FRESH = ['fullMarks', 'weekFlame']

const labBadgesOf = () => {
  const fresh = gameViewOf({ game: newGameBook(), care: {}, pets: new Map(), now: LAB_NOW })
  const school = {
    ...fresh.school,
    doneKeys: ['coins', 'pools', 'plans', 'risk', 'news'],
    rank: { ...fresh.school.rank, done: 5 },
    planRecord: { ...fresh.school.planRecord, rounds: 4 },
    weekTest: { ...fresh.school.weekTest, taken: 1, best: { right: 8, of: 8 } },
    ladder: { ...fresh.school.ladder, cleared: 2 }
  }

  const game = {
    ...fresh,
    school,
    flame: { ...fresh.flame, days: 9 },
    calls: { ...fresh.calls, total: 12 }
  }

  return badgesOf(game, { kept: ['firstCheckup', 'fourTreatWalk'] })
}

const rowsOf = () => SAMPLE_CARDS.map(({ label, card }) => {
  const code = codeOf(card)
  const post = postTextOf(card)

  return { label, kind: card.kind, code, post }
})

// A code with one letter changed, so its check fails: the page must say the link is broken.
const tamperedOf = (code) => {
  const last = code.at(-1) === 'A' ? 'B' : 'A'

  return `${ code.slice(0, -1) }${ last }`
}

const CardRow = ({ row }) => (
  <li className='toy-card flex flex-col gap-3 p-4'>
    <div className='flex flex-wrap items-baseline justify-between gap-2'>
      <h2 className='font-display text-xl font-bold'>{row.label}</h2>
      <code className='text-xs font-bold' style={{ color: 'var(--ink-soft)' }}>
        {row.kind === 'badge' ? 'achievement' : row.kind} · {row.code.length} characters
      </code>
    </div>
    <Link href={`/s/${ row.code }`} className='block'>
      <Image
        src={`/s/${ row.code }/opengraph-image`}
        alt={row.label}
        width={IMAGE_SIZE.width}
        height={IMAGE_SIZE.height}
        unoptimized
        className='h-auto w-full rounded-2xl border-2'
        style={{ borderColor: 'var(--edge)' }}
      />
    </Link>
    <p className='text-sm font-bold'>{row.post}</p>
    <p className='text-xs font-bold' style={{ color: 'var(--ink-soft)' }}>
      {row.post.length} of 200 characters, plus the link
    </p>
  </li>
)

export default function Page() {
  const rows = rowsOf()
  const tampered = tamperedOf(rows[0].code)

  return (
    <main className='mx-auto flex w-full max-w-3xl flex-col gap-6 p-4'>
      <header className='flex flex-col gap-1'>
        <h1 className='font-display text-3xl font-bold'>Share lab</h1>
        <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
          Every share card with sample data. Tap a picture for its page.
        </p>
        <p className='flex flex-wrap gap-x-4 text-sm font-bold'>
          <Link href='/s/not-a-card' className='toy-link'>A broken link</Link>
          <Link href={`/s/${ tampered }`} className='toy-link'>A changed link</Link>
        </p>
      </header>
      <section className='toy-card flex flex-col gap-3 p-4'>
        <h2 className='font-display text-xl font-bold'>The share sheet</h2>
        <ShareLabSheet />
      </section>
      <section className='toy-card flex flex-col gap-3 p-4'>
        <BadgeShelf badges={labBadgesOf()} fresh={LAB_FRESH} />
      </section>
      <FriendsLab />
      <ul className='flex flex-col gap-6'>
        {rows.map((row) => <CardRow key={row.code} row={row} />)}
      </ul>
    </main>
  )
}
