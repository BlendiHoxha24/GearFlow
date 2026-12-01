/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiProxyTarget = env.API_PROXY_TARGET || 'http://localhost:3000'

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      strictPort: true,
      // Forward API calls and uploaded images to the NestJS backend.
      proxy: {
        '/api': { target: apiProxyTarget, changeOrigin: true },
        '/uploads': { target: apiProxyTarget, changeOrigin: true },
      },
    },
    preview: {
      port: 4173,
      proxy: {
        '/api': { target: apiProxyTarget, changeOrigin: true },
        '/uploads': { target: apiProxyTarget, changeOrigin: true },
      },
    },
    test: {
      // Globals (describe/it/expect/vi) instead of importing from 'vitest': on Windows,
      // an explicit import can resolve to a differently-cased drive path ('d:' vs 'D:')
      // and load a second Vitest instance, which breaks every test.
      globals: true,
      // Canonical on-disk path (e.g. "D:\…" even when the terminal reports "d:\…"), so
      // module IDs, and therefore vi.mock() targets, are identical everywhere on Windows.
      root: realpathSync.native(fileURLToPath(new URL('.', import.meta.url))),
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
    },
  }
})
