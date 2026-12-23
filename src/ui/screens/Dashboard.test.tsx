import { screen, waitFor, within } from '@testing-library/react'
import type { Category } from '../../domain/types'
import { Dashboard } from './Dashboard'
import { renderWith, seedScenario, setupDb } from '../../test/render'

test('muestra saldo, deuda total y próximos pagos', async () => {
  const ctx = await setupDb()
  await seedScenario(ctx)
  renderWith(ctx, <Dashboard />)
  // La cifra sube desde cero hasta el saldo.
  const balance = await screen.findByLabelText('Saldo del mes')
  await waitFor(() => expect(balance).toHaveTextContent('S/ 500.00'), { timeout: 3000 })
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

test('cuánto puedes gastar: parte de las cuentas y descuenta lo que falta pagar', async () => {
  const ctx = await setupDb()
  await seedScenario(ctx) // Pensión de S/ 850 pendiente para el 19
  await ctx.repo.startAccounts({ cash: 20000, bank: 230000, wallet: null, card: 30000 }, ctx.today())
  renderWith(ctx, <Dashboard />)
  const card = await screen.findByLabelText('Cuánto puedes gastar')
  expect(card).toHaveTextContent('Puedes gastarS/ 1,650.00')
  expect(card).toHaveTextContent('Unos S/ 110.00 por día hasta el 31 de diciembre.')
  expect(card).toHaveTextContent('TienesS/ 2,500.00')
  expect(card).toHaveTextContent('1 pago que falta−S/ 850.00')
  expect(card).toHaveTextContent('No descuenta los S/ 300.00 que debes en tarjetas de crédito.')
})

test('cuánto puedes gastar: sin cuentas usa lo anotado, dice si falta y no aparece sin ingresos', async () => {
  const ctx = await setupDb()
  const { unmount } = renderWith(ctx, <Dashboard />)
  await screen.findByLabelText('Dónde está tu dinero')
  expect(screen.queryByLabelText('Cuánto puedes gastar')).toBeNull()
  unmount()
  await seedScenario(ctx) // quedan S/ 500 y falta pagar S/ 850
  renderWith(ctx, <Dashboard />)
  const card = await screen.findByLabelText('Cuánto puedes gastar')
  expect(card).toHaveTextContent('Te falta para los pagos de este mesS/ 350.00')
  expect(card).not.toHaveTextContent('por día')
})

test('cuánto puedes gastar: sin pagos pendientes lo dice, sin un cero suelto', async () => {
  const ctx = await setupDb()
  await ctx.repo.startAccounts({ cash: 20000, bank: null, wallet: null, card: null }, ctx.today())
  renderWith(ctx, <Dashboard />)
  const card = await screen.findByLabelText('Cuánto puedes gastar')
  expect(card).toHaveTextContent('Sin pagos pendientes este mes')
  expect(card).not.toHaveTextContent('S/ 0.00')
})
