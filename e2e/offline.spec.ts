import { expect, test } from '@playwright/test'
import { unlock } from './helpers'

test('manifest con acceso directo a la caja rápida', async ({ request }) => {
  const m = await (await request.get('/manifest.webmanifest')).json()
  expect(m).toMatchObject({ name: 'Finanzas Claras', lang: 'es-PE', display: 'standalone' })
  expect(m.shortcuts[0]).toMatchObject({ name: 'Registrar gasto', url: '/rapido' })
})

test('registra un gasto sin conexión y lo conserva al volver', async ({ page, context }) => {
  await unlock(page)
  await page.waitForFunction(() => navigator.serviceWorker?.controller !== null, null, { timeout: 15_000 })
  await context.setOffline(true)
  await page.reload()
  await unlock(page, '/rapido')
  await page.getByRole('textbox', { name: /qué gastaste/i }).fill('50 soles comida')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByText(/Llevas S\/ 50.00 en Comida este mes/)).toBeVisible()
  await page.reload()
  await unlock(page, '/movimientos')
  await expect(page.getByRole('list', { name: 'Movimientos' })).toContainText('S/ 50.00')
})
