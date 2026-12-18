import { screen } from '@testing-library/react'
import { Report, parsePeriodParam } from './Report'
import { renderWith, seedScenario, setupDb } from '../../test/render'

test('contiene las secciones en orden', async () => {
  const ctx = await setupDb()
  await seedScenario(ctx)
  renderWith(ctx, <Report />, '/reporte?periodo=2026-12')
  await screen.findByRole('heading', { name: 'Finanzas de la casa' })
  expect(screen.getAllByRole('heading').map(h => h.textContent)).toEqual(
    ['Finanzas de la casa', 'Gastos por categoría', 'Gastos de los últimos 6 meses (S/)', 'Deudas', 'Próximos pagos', 'Resumen'])
  expect(screen.getByLabelText('Saldo')).toHaveTextContent('S/ 500.00')
  expect(screen.getByRole('button', { name: /Imprimir/ })).toBeInTheDocument()
})

test.each([
  ['2026-12', { kind: 'month', year: 2026, index: 12 }],
  ['2026-T4', { kind: 'quarter', year: 2026, index: 4 }],
  ['2026', { kind: 'year', year: 2026, index: 1 }],
  ['basura', null],
])('parsePeriodParam(%s)', (s, p) => expect(parsePeriodParam(s)).toEqual(p))
