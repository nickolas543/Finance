import { expect, test } from '@playwright/test'
import { seedHeavyScenario, unlock } from './helpers'

test('el reporte con muchos datos imprime en una sola hoja A4', async ({ page }) => {
  await unlock(page)
  await seedHeavyScenario(page)
  await page.getByRole('link', { name: 'Reporte' }).click()
  await expect(page.getByRole('heading', { name: 'Finanzas de la casa' })).toBeVisible()
  await expect(page.getByRole('table', { name: 'Gastos por categoría' }).getByRole('row')).toHaveCount(1 + 8 + 1)
  await page.emulateMedia({ media: 'print' })
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true })
  await test.info().attach('reporte.pdf', { body: pdf, contentType: 'application/pdf' })
  if (process.env.SAVE_PDF) (await import('node:fs')).writeFileSync(process.env.SAVE_PDF, pdf)
  const pages = pdf.toString('latin1').match(/\/Type\s*\/Page(?!s)/g) ?? []
  expect(pages).toHaveLength(1)
})
