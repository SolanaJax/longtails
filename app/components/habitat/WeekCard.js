'use client'

import { ShareButton } from '@/app/components/shell/ShareButton'
import { weekCardOf } from '@/app/lib/share/build'

// "Your week" (game.week): the rules' ready lines, then the one lesson they point to, set apart,
// with a way to it when that lesson is open, and a way into the week test while it is open (the
// last line leads into it). On the welcome card once a week, and from the school path any day.

const BOX_CLASS = 'flex flex-col gap-3 rounded-2xl border-2 px-3 py-3'

const LESSON_CLASS = 'flex flex-col gap-2 rounded-xl px-3 py-2.5'

const openLessonOf = (path, key) => {
  const lessons = path.flatMap((unit) => unit.lessons)
  const lesson = lessons.find((item) => item.key === key)

  return lesson?.open ? lesson : null
}

/**
 * @param {{ week: Object, path: Object[], onLesson?: (key: string) => void,
 *   onTest?: () => void, titled?: boolean }} props path: game.school.path.
 *   week.lesson.lessonKey is the school lesson its line points to, or null. onLesson opens it;
 *   no button without it. onTest starts the week test while week.test.open.
 *   titled: off where the screen around it already says "Your week". pet: the share-card pet
 *   (the one with the most bond); no Share button without it.
 */
export const WeekCard = (props) => {
  const { week, path, onLesson = null, onTest = null, titled = true, pet = null } = props
  const lessonKey = week.lesson?.lessonKey ?? null
  const lesson = lessonKey ? openLessonOf(path, lessonKey) : null

  return (
    <section
      aria-label='Your week'
      className={BOX_CLASS}
      style={{ borderColor: 'var(--line)', background: 'var(--paper)' }}
    >
      {titled && <h3 className='font-display text-xl font-bold'>Your week</h3>}
      <ul className='flex flex-col gap-1.5 text-sm font-bold'>
        {week.lines.map((line) => <li key={line}>{line}</li>)}
      </ul>
      {week.test?.open && onTest && (
        <button type='button' className='toy-button toy-button-primary self-start' onClick={onTest}>
          Start the week {week.test.week} test
        </button>
      )}
      {week.lesson?.line && (
        <div className={LESSON_CLASS} style={{ background: 'var(--accent-soft)' }}>
          <p className='text-sm font-extrabold'>{week.lesson.line}</p>
          {lesson && onLesson && (
            <button
              type='button'
              className='toy-button toy-button-primary self-start'
              onClick={() => onLesson(lesson.key)}
            >
              Go to {lesson.title}
            </button>
          )}
        </div>
      )}
      <ShareButton card={weekCardOf(week, pet)} className='self-start' />
    </section>
  )
}
