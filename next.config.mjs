/** @type {import('next').NextConfig} */
const NEXT_CONFIG = {
  cacheComponents: true,
  devIndicators: false,

  // The share pictures are drawn on the server in a font the app ships (app/lib/share/png.js).
  outputFileTracingIncludes: {
    '/*': ['./app/lib/share/fonts/*']
  },

  partialPrefetching: true,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css'
      }
    }
  }
}

export default NEXT_CONFIG
