import { defineConfig, devices } from '@playwright/test'

// "dev" usa el servidor de desarrollo (permite sembrar datos de prueba);
// "prod" usa la versión compilada, con service worker, para probar instalación y modo sin internet.
// Sin la presentación del logo, que tapa la pantalla al abrir.
const noIntro = (origin: string) => ({ storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: 'intro', value: 'off' }] }] } })

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  use: { locale: 'es-PE', timezoneId: 'America/Lima' },
  projects: [
    { name: 'dev', testMatch: /report\.spec\.ts/, use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:5182', ...noIntro('http://localhost:5182') } },
    { name: 'prod', testMatch: /(offline|quick-entry)\.spec\.ts/, use: { ...devices['Pixel 7'], baseURL: 'http://localhost:4180', ...noIntro('http://localhost:4180') } },
  ],
  webServer: [
    { command: 'npm run dev -- --port 5182 --strictPort --mode e2e', url: 'http://localhost:5182', reuseExistingServer: false },
    { command: 'npm run build -- --mode e2e && npx vite preview --port 4180 --strictPort', url: 'http://localhost:4180', reuseExistingServer: false, timeout: 120_000 },
  ],
})
