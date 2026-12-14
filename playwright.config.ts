import { defineConfig } from '@playwright/test'
export default defineConfig({ workers: 2, testDir: './tests/e2e', use: { baseURL: 'http://127.0.0.1:5173', headless: true }, webServer: { command: 'npm run dev', url: 'http://127.0.0.1:5173', reuseExistingServer: true }, projects: [{ name: 'chromium', use: { browserName: 'chromium', channel: 'msedge' } }] })
