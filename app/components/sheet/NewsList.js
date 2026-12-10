import { agoText } from '@/app/lib/ago'

/**
 * The stories a pet is holding. `titled: false` leaves out the heading, for inside a Fold whose
 * row is the heading.
 */
export const NewsList = ({ news, now, titled = true }) => {
  if (news.length === 0) return null

  return (
    <section className='flex flex-col gap-2 px-5' aria-label='News'>
      {titled && <h3 className='font-display text-lg font-bold'>News it is holding</h3>}
      <ul className='flex flex-col gap-2'>
        {news.map((item) => (
          <li key={item.url + item.publishedAt}>
            <a
              href={item.url}
              target='_blank'
              rel='noreferrer'
              className='flex flex-col rounded-2xl border-2 px-3 py-2'
              style={{ borderColor: 'var(--line)', background: 'var(--paper)' }}
            >
              <span className='text-sm font-extrabold'>{item.title}</span>
              <span className='text-xs' style={{ color: 'var(--muted)' }}>
                {[item.source, agoText(item.publishedAt, now)].filter(Boolean).join(', ')}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
