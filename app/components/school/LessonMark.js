'use client'

import * as Icons from '@/app/components/pet/Icons'

// Each lesson's own icon, from LessonIcon (pet/Icons.js), or the book when it is missing. Read
// through the module, so a missing export never breaks the build.

// Looked up by name: the bundler checks plain `Icons.LessonIcon` at build time, and fails the
// build while the export is missing.
const NAMES = { icon: 'LessonIcon', keys: 'LESSON_ICON_KEYS' }

const LessonIcon = Icons[NAMES.icon] ?? null
const LESSON_ICON_KEYS = Icons[NAMES.keys] ?? []

/**
 * @param {{ lesson: string, size?: number }} props
 */
export const LessonMark = ({ lesson, size = 36 }) => {
  if (LessonIcon && LESSON_ICON_KEYS.includes(lesson)) {
    return <LessonIcon lesson={lesson} size={size} />
  }

  return <Icons.BookIcon size={Math.round(size * 0.8)} title={null} />
}
