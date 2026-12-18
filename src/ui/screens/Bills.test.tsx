import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Bills } from './Bills'
import { renderWith, setupDb } from '../../test/render'
import type { Bill, Movement } from '../../domain/types'

const pendientes = () => within(screen.getByRole('list', { name: 'Pagos pendientes' })).getAllByRole('listitem')

test('crear pago mensual y marcarlo pagado genera el siguiente', async () => {
  const ctx = await setupDb()
  renderWith(ctx, <Bills />)
  await userEvent.click(await screen.findByRole('button', { name: '＋ Nuevo pago' }))
  await userEvent.type(screen.getByLabelText('Concepto'), 'Pensión colegio')
  await userEvent.type(screen.getByLabelText('Monto'), '850')
  await userEvent.selectOptions(screen.getByLabelText('Categoría'), (await ctx.cat('Pensiones')).id)
  fireEvent.change(screen.getByLabelText('Fecha límite'), { target: { value: '2026-12-31' } })
  await userEvent.selectOptions(screen.getByLabelText('¿Se repite?'), 'monthly')
  await userEvent.click(screen.getByRole('button', { name: 'Guardar pago' }))
  expect(await screen.findByText('Pensión colegio')).toBeInTheDocument()
  await userEvent.click(within(pendientes()[0]).getByRole('button', { name: 'Marcar pagado' }))
  expect(await screen.findByText(/2027-01-31/)).toBeInTheDocument()
  expect(await ctx.repo.all<Movement>('movements')).toMatchObject([{ amountCents: 85000, date: '2026-12-17' }])
})

test('vencido resaltado y calendario', async () => {
  const ctx = await setupDb()
  await ctx.repo.put<Bill>('bills', {
    concept: 'Luz', amountCents: 12000, categoryId: (await ctx.cat('Casa y servicios')).id, dueDate: '2026-12-10',
    recurrence: 'monthly', anchorDay: 10, remindDays: [3, 1, 0], status: 'pending',
  })
  renderWith(ctx, <Bills />)
  expect(await screen.findByText('Luz')).toBeInTheDocument()
  expect(pendientes()[0]).toHaveClass('overdue')
  await userEvent.click(screen.getByRole('tab', { name: 'Calendario' }))
  const day10 = screen.getByLabelText('10 de diciembre')
  expect(day10).toHaveTextContent('Luz')
})
