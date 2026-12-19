import { screen, within } from '@testing-library/react'
import type { Category } from '../../domain/types'
import { Dashboard } from './Dashboard'
import { renderWith, seedScenario, setupDb } from '../../test/render'

test('muestra saldo, deuda total y próximos pagos', async () => {
  const ctx = await setupDb()
  await seedScenario(ctx)
  renderWith(ctx, <Dashboard />)
  expect(await screen.findByLabelText('Saldo del mes')).toHaveTextContent('S/ 500.00')
  expect(screen.getByLabelText('Ingresos')).toHaveTextContent('S/ 3,000.00')
  expect(screen.getByLabelText('Gastos')).toHaveTextContent('S/ 2,500.00')
  expect(screen.getByLabelText('Deuda total')).toHaveTextContent('S/ 700.00')
  expect(screen.getByRole('list', { name: 'Próximos pagos' })).toHaveTextContent('Pensión colegio')
  expect(screen.getByRole('search', { name: /registrar gasto/i })).toBeInTheDocument()
  const top = screen.getAllByRole('listitem').filter(li => li.classList.contains('top-cat'))
  expect(top[0]).toHaveTextContent('Comida')
  expect(top[0]).toHaveTextContent('36 %')
})

test('frase de resumen', async () => {
  const ctx = await setupDb()
  await seedScenario(ctx)
  renderWith(ctx, <Dashboard />)
  expect(await screen.findByText('Gastaste 18 % más en Comida que en noviembre.')).toBeInTheDocument()
})

test('sin datos invita a registrar', async () => {
  const ctx = await setupDb()
  renderWith(ctx, <Dashboard />)
  expect(await screen.findByText(/Aún no hay movimientos/)).toBeInTheDocument()
})

test('presupuesto del mes: invita a crearlo y luego muestra lo más cercano al límite', async () => {
  const ctx = await setupDb()
  await seedScenario(ctx)
  const { unmount } = renderWith(ctx, <Dashboard />)
  expect(await screen.findByLabelText('Presupuesto del mes')).toHaveTextContent('Ponle un límite')
  unmount()
  await ctx.repo.put<Category>('categories', { ...(await ctx.cat('Comida')), budgetCents: 100000 })
  await ctx.repo.put<Category>('categories', { ...(await ctx.cat('Salud')), budgetCents: 20000 })
  renderWith(ctx, <Dashboard />)
  const items = within(await screen.findByLabelText('Presupuesto del mes')).getAllByRole('listitem')
  expect(items.map(i => i.textContent)).toEqual(['SaludTe pasaste por S/ 100.00', 'ComidaTe quedan S/ 100.00'])
})
