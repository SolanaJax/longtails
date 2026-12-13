'use client'

import { Logo } from '@/app/components/shell/LogoPet'
import '@/app/globals.css'

export default function GlobalError({ retry }) {
  return (
    <html lang='en'>
      <head><title>Longtails</title></head>
      <body className='grid min-h-dvh place-items-center p-4'>
        <main className='toy-card flex w-full max-w-sm flex-col gap-4 p-5'>
          <h1><Logo /></h1>
          <p role='alert'>The farm could not load.</p>
          <button type='button' className='toy-button toy-button-primary' onClick={retry}>
            Try again
          </button>
          <button type='button' className='toy-button' onClick={() => window.location.reload()}>
            Reload page
          </button>
        </main>
      </body>
    </html>
  )
}
