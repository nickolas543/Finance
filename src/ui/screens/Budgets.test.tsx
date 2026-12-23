import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Category } from '../../domain/types'
import { renderWith, seedScenario, setupDb } from '../../test/render'
import { Budgets } from './Budgets'

test('pone un límite usando el gasto habitual, lo cambia y lo quita', async () => {
  const ctx = await setupDb()
  await seedScenario(ctx) // Comida: S/ 762.71 en noviembre y S/ 900 en diciembre
  renderWith(ctx, <Budgets />)
  await userEvent.click(await screen.findByRole('button', { name: 'Poner límite a Comida' }))
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
  expect(screen.getByRole('alert')).toHaveTextContent('Falta el monto.')
  await userEvent.click(screen.getByRole('button', { name: /Usar lo habitual: S\/ 770.00/ }))
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))

  const list = await screen.findByRole('list', { name: 'Categorías con límite' })
  expect(list).toHaveTextContent('S/ 900.00 de S/ 770.00')
  expect(list).toHaveTextContent('Te pasaste por S/ 130.00')
  expect((await ctx.cat('Comida')).budgetCents).toBe(77000)

  await userEvent.click(screen.getByRole('button', { name: 'Cambiar límite de Comida' }))
  const box = screen.getByRole('textbox', { name: /Límite al mes/ })
  expect(box).toHaveValue('770.00')
  await userEvent.clear(box)
  await userEvent.type(box, '1,000{enter}')
  expect(await screen.findByText('S/ 1,000.00', { selector: 'li *' })).toBeInTheDocument()
  expect(within(screen.getByRole('list', { name: 'Categorías con límite' })).getByRole('progressbar')).toHaveAttribute('aria-valuetext', '90 %. Te quedan S/ 100.00')

  await userEvent.click(screen.getByRole('button', { name: 'Cambiar límite de Comida' }))
  await userEvent.click(screen.getByRole('button', { name: 'Quitar límite' }))
  expect(await screen.findByRole('button', { name: 'Poner límite a Comida' })).toBeInTheDocument()
  expect((await ctx.cat('Comida')).budgetCents).toBeNull()
})

test('suma el total y cuenta los días que faltan', async () => {
  const ctx = await setupDb()
  await seedScenario(ctx)
  for (const [name, cents] of [['Comida', 100000], ['Transporte', 60000]] as const)
    await ctx.repo.put<Category>('categories', { ...(await ctx.cat(name)), budgetCents: cents })
  renderWith(ctx, <Budgets />)
  const total = await screen.findByLabelText('Presupuesto total', { selector: '.card' })
  expect(total).toHaveTextContent('Total de diciembre')
  expect(total).toHaveTextContent('S/ 1,300.00 de S/ 1,600.00')
  expect(total).toHaveTextContent('Faltan 14 días')
})

test('solo ofrece categorías de gasto', async () => {
  const ctx = await setupDb()
  renderWith(ctx, <Budgets />)
  expect(await screen.findByRole('button', { name: 'Poner límite a Comida' })).toBeInTheDocument()
  expect(screen.queryByText('Sueldo')).toBeNull()
})
