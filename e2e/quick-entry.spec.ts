import { expect, test } from '@playwright/test'
import { unlock } from './helpers'

test('registrar un gasto toma menos de 15 segundos', async ({ page }) => {
  await unlock(page)
  const start = Date.now()
  await page.getByRole('link', { name: 'Registrar', exact: true }).click()
  await page.getByRole('textbox', { name: /qué gastaste/i }).fill('pensión 850')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByText(/Llevas S\/ 850.00 en Pensiones/)).toBeVisible()
  expect(Date.now() - start).toBeLessThan(15_000)
})
