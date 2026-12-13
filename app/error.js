'use client'

import { LoadFailed } from '@/app/components/habitat/LoadFailed'

export default function ErrorPage({ retry }) {
  return (
    <main>
      <LoadFailed message='This page could not load. Please try again.' onRetry={retry} />
    </main>
  )
}
