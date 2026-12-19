import { expect, test } from '@playwright/test'
import { unlock } from './helpers'

test('registrar un gasto toma menos de 15 segundos', async ({ page }) => {
  await unlock(page)
  const start = Date.now()
  await page.getByRole('link', { name: 'Registrar', exact: true }).click()
  // Inicio tiene una casilla con la misma etiqueta: hay que esperar a que cambie la pantalla.
  await expect(page.getByRole('heading', { name: 'Registrar' })).toBeVisible()
  await page.getByRole('textbox', { name: /qué gastaste/i }).fill('pensión 850')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByText(/Llevas S\/\s850.00 en Pensiones/)).toBeVisible()
  expect(Date.now() - start).toBeLessThan(15_000)
})
