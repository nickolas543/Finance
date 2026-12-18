import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Movements } from './Movements'
import { renderWith, seedScenario, setupDb } from '../../test/render'
import type { Movement } from '../../domain/types'

const items = () => within(screen.getByRole('list', { name: 'Movimientos' })).getAllByRole('listitem')

test('lista, busca y filtra', async () => {
  const ctx = await setupDb()
  await seedScenario(ctx)
  renderWith(ctx, <Movements />)
  await screen.findByRole('list', { name: 'Movimientos' })
  expect(items()).toHaveLength(7)
  await userEvent.type(screen.getByLabelText('Buscar'), 'transp')
  expect(items()).toHaveLength(1)
  await userEvent.clear(screen.getByLabelText('Buscar'))
  await userEvent.selectOptions(screen.getByLabelText('Categoría'), (await ctx.cat('Comida')).id)
  expect(items()).toHaveLength(2)
  await userEvent.click(screen.getByRole('tab', { name: 'Ingresos' }))
  expect(screen.getByText(/No hay movimientos/)).toBeInTheDocument()
})

test('editar monto', async () => {
  const ctx = await setupDb()
  await seedScenario(ctx)
  renderWith(ctx, <Movements />)
  await userEvent.type(await screen.findByLabelText('Buscar'), 'salud')
  await userEvent.click(within(items()[0]).getByRole('button'))
  const monto = screen.getByLabelText('Monto')
  await userEvent.clear(monto)
  await userEvent.type(monto, '310.50')
  await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  const salud = (await ctx.repo.all<Movement>('movements')).find(m => m.description === 'Salud')!
  expect(salud.amountCents).toBe(31050)
})

test('eliminar pide confirmación, va a papelera y se restaura', async () => {
  const ctx = await setupDb()
  await seedScenario(ctx)
  renderWith(ctx, <Movements />)
  await userEvent.type(await screen.findByLabelText('Buscar'), 'salud')
  await userEvent.click(within(items()[0]).getByRole('button'))
  await userEvent.click(screen.getByRole('button', { name: 'Eliminar' }))
  expect(screen.getByText(/irá a la papelera/i)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Sí, eliminar' }))
  expect(await screen.findByText(/No hay movimientos/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /Papelera/ }))
  await userEvent.click(await screen.findByRole('button', { name: 'Restaurar' }))
  expect((await ctx.repo.all<Movement>('movements')).some(m => m.description === 'Salud')).toBe(true)
})
