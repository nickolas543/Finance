import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Settings } from './Settings'
import { renderWith, setupDb } from '../../test/render'
import { hashPin, verifyPin, type StoredPin } from '../../security/pin'

test('crear y renombrar categoría; Deudas no se puede borrar', async () => {
  const ctx = await setupDb()
  renderWith(ctx, <Settings />)
  await userEvent.type(await screen.findByLabelText('Nueva categoría'), 'Mascotas')
  await userEvent.click(screen.getByRole('button', { name: 'Agregar' }))
  const row = await screen.findByRole('listitem', { name: 'Mascotas' })
  await userEvent.click(within(row).getByRole('button', { name: 'Editar' }))
  const input = within(row).getByLabelText('Nombre')
  await userEvent.clear(input)
  await userEvent.type(input, 'Mascota{enter}')
  expect(await screen.findByRole('listitem', { name: 'Mascota' })).toBeInTheDocument()
  await userEvent.click(within(screen.getByRole('listitem', { name: 'Deudas' })).getByRole('button', { name: 'Editar' }))
  expect(within(screen.getByRole('listitem', { name: 'Deudas' })).queryByRole('button', { name: 'Eliminar' })).toBeNull()
  await userEvent.click(within(screen.getByRole('listitem', { name: 'Mascota' })).getByRole('button', { name: 'Editar' }))
  await userEvent.click(within(screen.getByRole('listitem', { name: 'Mascota' })).getByRole('button', { name: 'Eliminar' }))
  await waitFor(() => expect(screen.queryByRole('listitem', { name: 'Mascota' })).toBeNull())
})

test('cambiar PIN pide el actual', async () => {
  const ctx = await setupDb()
  await ctx.db.meta.put({ key: 'pin', value: await hashPin('1111') })
  renderWith(ctx, <Settings />)
  await userEvent.type(await screen.findByLabelText('PIN actual'), '0000')
  await userEvent.type(screen.getByLabelText('PIN nuevo'), '2468')
  await userEvent.click(screen.getByRole('button', { name: 'Cambiar PIN' }))
  expect(await screen.findByText('El PIN actual no es correcto.')).toBeInTheDocument()
  await userEvent.clear(screen.getByLabelText('PIN actual'))
  await userEvent.type(screen.getByLabelText('PIN actual'), '1111')
  await userEvent.click(screen.getByRole('button', { name: 'Cambiar PIN' }))
  expect(await screen.findByText('PIN cambiado.')).toBeInTheDocument()
  const stored = (await ctx.db.meta.get('pin'))!.value as StoredPin
  expect(await verifyPin('2468', stored)).toBe(true)
})

test('días de aviso por defecto', async () => {
  const ctx = await setupDb()
  renderWith(ctx, <Settings />)
  const seven = await screen.findByRole('checkbox', { name: '7 días antes' })
  expect(screen.getByRole('checkbox', { name: '3 días antes' })).toBeChecked()
  expect(seven).not.toBeChecked()
  await userEvent.click(seven)
  await userEvent.click(screen.getByRole('checkbox', { name: 'El mismo día' }))
  expect((await ctx.db.meta.get('remindDays'))!.value).toEqual([7, 3, 1])
})
