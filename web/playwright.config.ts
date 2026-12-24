import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { defineConfig } from '@playwright/test'

export const CHROME = process.env.BUNDLED ? undefined : [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium',
].find(existsSync)
const port = Number(process.env.TEST_PORT ?? 12549)

export default defineConfig({
  testDir: 'e2e',
  outputDir: '../.cache/playwright',
  fullyParallel: true,
  workers: 3,
  timeout: 90_000,
  expect: { timeout: 30_000 },
  reporter: 'list',
  use: { baseURL: `http://localhost:${port}`, launchOptions: { executablePath: CHROME, env: { ...process.env, MAC_CHROMIUM_TMPDIR: tmpdir() } as Record<string, string> } },
  webServer: { command: `node node_modules/vite/bin/vite.js preview --configLoader native --host localhost --port ${port} --strictPort`, port, reuseExistingServer: false },
})
