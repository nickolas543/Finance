import { expect, test } from '@playwright/test'
import { seedHeavyScenario, unlock } from './helpers'

test('el reporte con muchos datos imprime en una sola hoja A4', async ({ page }) => {
  await unlock(page)
  await seedHeavyScenario(page)
  await page.getByRole('link', { name: 'Reporte' }).click()
  await expect(page.getByRole('heading', { name: 'Finanzas de la casa' })).toBeVisible()
  // encabezado + ingresos (total, 3) + gastos (total, 6) + saldo + deuda
  await expect(page.getByRole('table', { name: 'Balance' }).getByRole('row')).toHaveCount(1 + 4 + 7 + 2)

  await expect(page.getByRole('table', { name: 'Saldo de las cuentas' }).getByRole('row')).toHaveCount(4 + 1 + 2) // 4, otras, total y lo que se puede gastar
  await expect(page.locator('.rp-meter')).toHaveCount(4 + 3)

  // En el celular la hoja se ve completa a lo ancho, y "Ampliar" la muestra a tamaño real.
  const sheet = page.locator('.sheet')
  await page.setViewportSize({ width: 360, height: 780 })
  await expect.poll(async () => (await sheet.boundingBox())!.width).toBeLessThanOrEqual(330)
  await page.getByRole('button', { name: 'Ampliar' }).click()
  await expect.poll(async () => (await sheet.boundingBox())!.width).toBeGreaterThan(790)

  await page.emulateMedia({ media: 'print' })
  // Nada queda cortado dentro de la hoja.
  expect(await sheet.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0)
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true })
  await test.info().attach('reporte.pdf', { body: pdf, contentType: 'application/pdf' })
  if (process.env.SAVE_PDF) (await import('node:fs')).writeFileSync(process.env.SAVE_PDF, pdf)
  const pages = pdf.toString('latin1').match(/\/Type\s*\/Page(?!s)/g) ?? []
  expect(pages).toHaveLength(1)
})
