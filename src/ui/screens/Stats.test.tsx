import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Stats } from './Stats'
import { renderWith, seedScenario, setupDb } from '../../test/render'

test('tabla con porcentajes, comparación y 6 meses', async () => {
  const ctx = await setupDb()
  await seedScenario(ctx)
  renderWith(ctx, <Stats />)
  const table = await screen.findByRole('table', { name: 'Gastos por categoría' })
  const rows = within(table).getAllByRole('row').slice(1)
  expect(rows[0]).toHaveTextContent('Comida')
  expect(rows[0]).toHaveTextContent('S/ 900.00')
  expect(rows[0]).toHaveTextContent('36 %')
  expect(rows[0]).toHaveTextContent('▲ 18 %')
  expect(within(table).getByText('S/ 2,500.00')).toBeInTheDocument()
  expect(within(screen.getByRole('list', { name: 'Gastos de los últimos 6 meses' })).getAllByRole('listitem')).toHaveLength(6)
})

test('cambiar periodo', async () => {
  const ctx = await setupDb()
  await seedScenario(ctx)
  renderWith(ctx, <Stats />)
  expect(await screen.findByRole('heading', { name: /diciembre 2026/i })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Periodo anterior' }))
  expect(screen.getByRole('heading', { name: /noviembre 2026/i })).toBeInTheDocument()
  expect(within(screen.getByRole('table', { name: 'Gastos por categoría' })).getAllByRole('row').slice(1)[0]).toHaveTextContent('100 %')
  await userEvent.click(screen.getByRole('tab', { name: 'Año' }))
  expect(screen.getByRole('heading', { name: /2026/ })).toBeInTheDocument()
})
