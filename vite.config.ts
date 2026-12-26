import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/** Lets the game draw under the phone's notch and system bars. Only the app needs it. */
const coverWholeScreen = (): Plugin => ({
  name: 'cover-whole-screen',
  transformIndexHtml: (html) =>
    html.replace('initial-scale=1.0', 'initial-scale=1.0, viewport-fit=cover'),
})

export default defineConfig(({ mode }) => ({
  // GitHub Pages serves the site from /<repo>/; the deploy workflow sets BASE_PATH.
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), tailwindcss(), ...(mode === 'app' ? [coverWholeScreen()] : [])],
  test: {
    include: ['tests/**/*.test.ts', 'src/**/*.test.ts'],
    environment: 'node',
    // The first sea path across an ocean takes a second or more to find, and
    // CI runners are slower than a desk: many tests meet such a path cold.
    testTimeout: 30_000,
  },
}))
