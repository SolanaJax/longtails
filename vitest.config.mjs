import { fileURLToPath } from 'node:url'
import { transformWithOxc } from 'vite'
import { defineConfig } from 'vitest/config'

// The screens (and a few lib hooks) are .js files with JSX in them, as Next reads them. Tests
// that render a screen (react-dom/server) need them read as JSX too.
const APP_FILE = /\/app\/.+\.js$/

const APP_AS_JSX = {
  name: 'app-as-jsx',
  enforce: 'pre',
  transform: (code, id) => {
    if (!APP_FILE.test(id) || id.endsWith('.test.js')) return null

    return transformWithOxc(code, id, { lang: 'jsx', jsx: { runtime: 'automatic' } })
  }
}

export default defineConfig({
  plugins: [APP_AS_JSX],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('.', import.meta.url))
    }
  },
  test: {
    include: ['app/**/*.test.js'],
    environment: 'node',

    // Some tests play hundreds of sample days or build 120 walks, which takes longer than the
    // default 5 seconds when every test file runs at once.
    testTimeout: 60_000
  }
})
