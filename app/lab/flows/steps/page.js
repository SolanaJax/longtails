import Link from 'next/link'
import { Frame } from '@/app/components/shell/Frame'
import { StepsLab } from '@/app/lab/flows/StepsLab'

export const metadata = {
  title: 'Feed and Trim steps · Longtails',
  description: 'A feed and a trim, step by step, with example numbers.'
}

// A full screen tall, so the footer stays below the fold while the steps play.
const PAGE_CLASS = 'mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-3 px-3 pt-3'

export default function Page() {
  return (
    <Frame>
      <div className={PAGE_CLASS}>
        <div className='flex flex-col px-1'>
          <h1 className='font-display text-lg font-bold leading-tight'>
            Feed and Trim, step by step
          </h1>
          <p className='text-xs' style={{ color: 'var(--ink-soft)' }}>
            Example numbers. Nothing is bought or sold here. Back to the{' '}
            <Link href='/lab/flows' className='toy-link'>money screens</Link>.
          </p>
        </div>
        <StepsLab />
      </div>
    </Frame>
  )
}
