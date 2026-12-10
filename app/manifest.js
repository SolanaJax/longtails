// Lets phones install Longtails like an app. The icons come from scripts/app-icons.mjs.
export default function Manifest() {
  return {
    name: 'Longtails',
    short_name: 'Longtails',
    description: 'Your coins as pets. Play a few minutes a day and learn to invest.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f8f1e4',
    theme_color: '#7142cf',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable'
      }
    ]
  }
}
