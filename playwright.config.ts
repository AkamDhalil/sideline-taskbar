import { defineConfig, devices } from '@playwright/test'

/** Needs a local Postgres superuser (PGHOST, PGPORT, PGUSER). See README. */
export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: 'http://localhost:4173', trace: 'retain-on-failure', launchOptions: { executablePath: process.env.CHROMIUM_PATH } },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } }, testIgnore: /mobile/ },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /mobile/ },
  ],
  webServer: [
    { command: 'node e2e/local-supabase.mjs', url: 'http://localhost:54321/' },
    {
      command: 'npx vite build --outDir node_modules/.e2e && npx vite preview --outDir node_modules/.e2e --port 4173',
      url: 'http://localhost:4173',
      env: { VITE_SUPABASE_URL: 'http://localhost:54321', VITE_SUPABASE_ANON_KEY: 'local-test-key' },
    },
  ],
})
