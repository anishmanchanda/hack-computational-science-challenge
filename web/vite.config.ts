import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const headers = { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' }
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { fs: { allow: ['..'] } },
  preview: { headers },
  build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 1500 },
})
