import { Fredoka, Nunito } from 'next/font/google'
import { PetStyles } from '@/app/components/pet/PetStyles'
import { Providers } from '@/app/components/shell/Providers'
import { metadataBaseOf } from '@/app/lib/site'
import './globals.css'

const display = Fredoka({
  variable: '--font-display-face',
  subsets: ['latin'],
  weight: ['500', '600', '700']
})

const body = Nunito({
  variable: '--font-body',
  subsets: ['latin'],
  weight: ['500', '600', '700', '800', '900']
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
    { media: '(prefers-color-scheme: light)', color: '#f8f1e4' },
    { media: '(prefers-color-scheme: dark)', color: '#16131c' }
  ]
}

export default function RootLayout({ children }) {
  return (
    <html lang='en' className={`${ display.variable } ${ body.variable } h-full antialiased`}>
      <body className='flex min-h-full flex-col'>
        <PetStyles />
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
