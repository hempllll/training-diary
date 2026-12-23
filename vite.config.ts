import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

// For `npm run phone`, the live preview on a phone in the same Wi-Fi. Only in the
// dev server, never in the build: names the app "Training (preview)" and fills in
// crypto.randomUUID, which browsers leave out on plain http pages.
const phonePreview: Plugin = {
  name: 'phone-preview',
  apply: 'serve',
  transformIndexHtml: (html) => ({
    html: html.replace('content="Training"', 'content="Training (preview)"'),
    tags: [
      {
        tag: 'script',
        injectTo: 'head-prepend',
        children: `crypto.randomUUID ??= () =>
          '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) =>
            (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16))`,
      },
    ],
  }),
}

// https://vite.dev/config/
export default defineConfig({
  // Served from https://hempllll.github.io/training-diary/ on GitHub Pages,
  // so assets must resolve under the /training-diary/ subpath.
  base: '/training-diary/',
  plugins: [
    react(),
    phonePreview,
    // Generates the web app manifest and a Workbox service worker that
    // precaches the build, so the installed app works offline in the gym.
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Training Diary',
        short_name: 'Training',
        description: 'Track your gym workouts and progress per exercise.',
        theme_color: '#101317',
        background_color: '#101317',
        display: 'standalone',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
  },
})
