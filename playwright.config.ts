import { defineConfig, devices } from '@playwright/test'

// "dev" usa el servidor de desarrollo (permite sembrar datos de prueba);
// "prod" usa la versión compilada, con service worker, para probar instalación y modo sin internet.
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  use: { locale: 'es-PE', timezoneId: 'America/Lima' },
  projects: [
    { name: 'dev', testMatch: /report\.spec\.ts/, use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:5180' } },
    { name: 'prod', testMatch: /(offline|quick-entry)\.spec\.ts/, use: { ...devices['Pixel 7'], baseURL: 'http://localhost:4180' } },
  ],
  webServer: [
    { command: 'npm run dev -- --port 5180 --strictPort', url: 'http://localhost:5180', reuseExistingServer: true },
    { command: 'npm run build && npx vite preview --port 4180 --strictPort', url: 'http://localhost:4180', reuseExistingServer: true, timeout: 120_000 },
  ],
})
