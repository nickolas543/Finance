import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Debts } from './Debts'
import { renderWith, setupDb } from '../../test/render'
import type { Debt, Movement } from '../../domain/types'

test('crear deuda, abonar y ver progreso', async () => {
  const ctx = await setupDb()
  renderWith(ctx, <Debts />)
  await userEvent.click(await screen.findByRole('button', { name: '＋ Nueva deuda' }))
  await userEvent.type(screen.getByLabelText('¿A quién?'), 'Banco')
  await userEvent.type(screen.getByLabelText('Monto total'), '1000')
  await userEvent.click(screen.getByRole('button', { name: 'Guardar deuda' }))
  const card = await screen.findByRole('article', { name: 'Banco' })
  expect(card).toHaveTextContent('S/ 1,000.00')
  await userEvent.click(within(card).getByRole('button', { name: 'Registrar abono' }))
  await userEvent.type(within(card).getByLabelText('Monto del abono'), '300')
  await userEvent.click(within(card).getByRole('button', { name: 'Guardar abono' }))
  expect(await within(card).findByText('30 % pagado')).toBeInTheDocument()
  expect(card).toHaveTextContent('Falta S/ 700.00')
  const ms = await ctx.repo.all<Movement>('movements')
  expect(ms).toMatchObject([{ amountCents: 30000, categoryId: (await ctx.cat('Deudas')).id }])
})

test('pestañas Debo / Me deben y estado vencida', async () => {
  const ctx = await setupDb()
  await ctx.repo.put<Debt>('debts', { counterparty: 'Tío Juan', direction: 'owed_to_me', originalCents: 50000, interestPct: null, startDate: '2026-01-01', dueDate: null, installments: null })
  await ctx.repo.put<Debt>('debts', { counterparty: 'Caja', direction: 'i_owe', originalCents: 50000, interestPct: null, startDate: '2026-01-01', dueDate: '2026-11-30', installments: null })
  renderWith(ctx, <Debts />)
  const caja = await screen.findByRole('article', { name: 'Caja' })
  expect(within(caja).getByText('Vencida')).toBeInTheDocument()
  expect(screen.queryByRole('article', { name: 'Tío Juan' })).toBeNull()
  await userEvent.click(screen.getByRole('tab', { name: /Me deben/ }))
  expect(await screen.findByRole('article', { name: 'Tío Juan' })).toBeInTheDocument()
})
