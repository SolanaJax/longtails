import { Geist_Pixel, Jersey_10 } from 'next/font/google'
import { Providers } from '@/app/components/shell/Providers'
import { metadataBaseOf } from '@/app/lib/site'
import './globals.css'

// Two pixel fonts, so the words sit on the same kind of grid as the pets: a chunky one for
// titles, keys and numbers that matter, and a thin one that stays easy to read in long lines.
// Both have clear digits (a 5 that is not an S), which a page full of prices needs.
const display = Jersey_10({
  variable: '--font-display-face',
  subsets: ['latin'],
  weight: ['400']
})

const body = Geist_Pixel({
  variable: '--font-body',
  subsets: ['latin'],
  weight: ['400'],
  adjustFontFallback: false
})

const siteBase = metadataBaseOf(process.env.SITE_URL)

export const metadata = {
  ...(siteBase && { metadataBase: siteBase }),
  title: 'Longtails',
  description: 'Your Solana coins as little pets, their moods set by live CoinGecko data. Play ' +
    'a few minutes a day and learn to invest.',
  applicationName: 'Longtails',
  appleWebApp: {
    capable: true,
    title: 'Longtails',
    statusBarStyle: 'default'
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }
    ],
    apple: '/icons/apple-touch-icon.png'
  }
}

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fff0c8' },
    { media: '(prefers-color-scheme: dark)', color: '#251d32' }
  ]
}

export default function RootLayout({ children }) {
  return (
    <html lang='en' className={`${ display.variable } ${ body.variable } h-full antialiased`}>
      <body className='flex min-h-full flex-col'>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
