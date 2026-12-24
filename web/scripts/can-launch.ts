/** Exits 0 if the browser that the interface tests would use can start here. */
import { chromium } from '@playwright/test'
import { tmpdir } from 'node:os'
import { CHROME } from '../playwright.config.ts'

try {
  const b = await chromium.launch({ executablePath: CHROME, env: { ...process.env, MAC_CHROMIUM_TMPDIR: tmpdir() } as Record<string, string>, timeout: 20_000 })
  await b.close()
} catch (e) {
  console.log('Browser did not start: ' + (e as Error).message.split('\n')[0])
  process.exit(1)
}
