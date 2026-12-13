import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import globals from 'globals'

// `globals` comes with eslint-config-next, so it needs no package of its own. App code runs in
// the browser and on the server, scripts and config only in Node.
const eslintConfig = defineConfig([
  ...nextVitals,
  {
    files: ['**/*.{js,mjs,jsx}'],
    rules: { 'no-undef': 'error' }
  },
  {
    files: ['app/**/*.{js,jsx}'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } }
  },
  {
    files: ['scripts/**/*.mjs', '*.config.mjs'],
    languageOptions: { globals: globals.node }
  },
  {
    files: ['**/*.test.js'],
    languageOptions: { globals: { ...globals.node, ...globals.vitest } }
  },

  // The untracked demo video has its own rendering scripts outside the app.
  globalIgnores([
    'video/**',
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts'
  ])
])

export default eslintConfig
