import { screen, within } from '@testing-library/react'
import type { Category, Goal } from '../../domain/types'
import { Report, parsePeriodParam } from './Report'
import { renderWith, seedScenario, setupDb } from '../../test/render'

test('contiene las secciones en orden', async () => {
  const ctx = await setupDb()
  await seedScenario(ctx)
  renderWith(ctx, <Report />, '/reporte?periodo=2026-12')
  await screen.findByRole('heading', { name: 'Finanzas de la casa' })
  expect(screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent)).toEqual(
    ['Finanzas de la casa', 'Balance', 'Análisis', 'Composición', 'Cuentas, presupuesto y metas', 'Deudas y pagos', 'Tendencia de 6 meses'])
  const balance = screen.getByRole('table', { name: 'Balance' })
  expect(within(balance).getAllByRole('columnheader').map(h => h.textContent)).toEqual(['Concepto', 'Octubre', 'Noviembre', 'Diciembre', 'Cambio'])
  expect(within(balance).getByRole('row', { name: /^Saldo/ })).toHaveTextContent('S/ 500.00')
  expect(within(balance).getByRole('row', { name: /^Gastos/ })).toHaveTextContent('S/ 2,500.00')
  expect(within(balance).getByRole('row', { name: /^Deuda pendiente/ })).toHaveTextContent('S/ 700.00')
  expect(screen.getByRole('button', { name: /Imprimir/ })).toBeInTheDocument()
})

test('muestra cuentas, lo que se puede gastar, presupuesto y metas', async () => {
  const ctx = await setupDb()
  await seedScenario(ctx) // gasto en Comida: S/ 900; falta pagar S/ 850
  await ctx.repo.startAccounts({ cash: 20000, bank: 230000, wallet: null, card: 30000 }, ctx.today())
  for (const [n, budgetCents] of [['Comida', 80000], ['Salud', 60000]] as const) await ctx.repo.put<Category>('categories', { ...(await ctx.cat(n)), budgetCents })
  await ctx.repo.put<Goal>('goals', { name: 'Universidad', targetCents: 300000, initialCents: 30000, dueDate: '2027-03-15' })
  renderWith(ctx, <Report />, '/reporte?periodo=2026-12')
  const table = await screen.findByRole('table', { name: 'Saldo de las cuentas' })
  expect(within(table).getAllByRole('row').map(r => r.textContent)).toEqual([
    'EfectivoS/ 200.00', 'BancoS/ 2,300.00', 'Tarjeta de crédito-S/ 300.00', 'Total sin tarjetas de créditoS/ 2,500.00', 'Puedes gastar este mesS/ 1,350.00',
  ])
  const panel = table.closest('.rp-panel')!
  expect(panel).toHaveTextContent('Presupuesto de diciembre (S/)Comida900 de 800112 %Salud300 de 60050 %')
  expect(panel).toHaveTextContent('Universidad300 de 3,00010 %900 al mes hasta el 15/03/2027')
})

test('sin nada configurado lo dice, y en un mes pasado el presupuesto es el de ese mes', async () => {
  const ctx = await setupDb()
  await seedScenario(ctx)
  await ctx.repo.put<Category>('categories', { ...(await ctx.cat('Comida')), budgetCents: 80000 })
  renderWith(ctx, <Report />, '/reporte?periodo=2026-11')
  const panel = (await screen.findByText('Dónde está el dinero')).closest('.rp-panel')!
  expect(panel).toHaveTextContent('Aún no hay saldos. Se agregan en Cuentas.')
  expect(panel).toHaveTextContent('Presupuesto de noviembre (S/)Comida763 de 80095 %')
  expect(panel).toHaveTextContent('Sin metas. Se crean en Metas.')
  expect(panel).not.toHaveTextContent('Puedes gastar')
})

test.each([
  ['2026-12', { kind: 'month', year: 2026, index: 12 }],
  ['2026-T4', { kind: 'quarter', year: 2026, index: 4 }],
  ['2026', { kind: 'year', year: 2026, index: 1 }],
  ['basura', null],
])('parsePeriodParam(%s)', (s, p) => expect(parsePeriodParam(s)).toEqual(p))
