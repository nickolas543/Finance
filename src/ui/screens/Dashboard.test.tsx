import { screen } from '@testing-library/react'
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
  expect(screen.getByRole('link', { name: /registrar gasto/i })).toHaveAttribute('href', '/rapido')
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
