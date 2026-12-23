import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Account, Movement } from '../../domain/types'
import { renderWith, seedScenario, setupDb, TEST_TODAY } from '../../test/render'
import { Accounts } from './Accounts'
import { Bills } from './Bills'
import { Dashboard } from './Dashboard'
import { QuickEntry } from './QuickEntry'

const START = { cash: 18000, bank: 230000, wallet: 9500, card: null }
const total = () => screen.findByLabelText('Total en tus cuentas')
const list = () => screen.getByRole('list', { name: 'Tus cuentas' })

test('la primera vez pregunta cuánto hay en cada lugar y crea solo lo que se usa', async () => {
  const ctx = await setupDb()
  renderWith(ctx, <Accounts />)
  const save = await screen.findByRole('button', { name: 'Guardar saldos' })
  await userEvent.click(save)
  expect(screen.getByRole('alert')).toHaveTextContent('Escribe cuánto tienes en al menos un lugar.')
  await userEvent.type(screen.getByLabelText('Efectivo'), '180')
  await userEvent.type(screen.getByLabelText('Yape'), 'abc')
  await userEvent.click(save)
  expect(screen.getByRole('alert')).toHaveTextContent('Revisa los montos')
  expect(await ctx.repo.all('accounts')).toHaveLength(1)
  await userEvent.clear(screen.getByLabelText('Yape'))
  await userEvent.type(screen.getByLabelText('Banco (tarjeta de débito)'), '2,300')
  await userEvent.type(screen.getByLabelText(/Tarjeta de crédito/), '300')
  await userEvent.click(save)
  expect(await total()).toHaveTextContent('S/ 2,480.00')
  expect(await total()).toHaveTextContent('Debes en tarjetas de crédito S/ 300.00')
  expect(within(list()).getAllByRole('listitem').map(li => li.querySelector('.list__title')!.textContent)).toEqual(['Efectivo', 'Banco', 'Tarjeta de crédito'])
})

test('pasar dinero cambia los dos saldos, no el total, y se puede deshacer', async () => {
  const ctx = await setupDb()
  await ctx.repo.startAccounts(START, TEST_TODAY)
  renderWith(ctx, <Accounts />)
  await userEvent.click(await screen.findByRole('button', { name: 'Pasar dinero' }))
  await userEvent.type(screen.getByLabelText('Monto'), '200{enter}')
  expect(await screen.findByRole('status')).toHaveTextContent('Pasaste S/ 200.00 de Banco a Efectivo.')
  expect(list()).toHaveTextContent('S/ 2,100.00')
  expect(list()).toHaveTextContent('S/ 380.00')
  expect(await total()).toHaveTextContent('S/ 2,575.00')
  expect(await ctx.repo.all<Movement>('movements')).toHaveLength(0)
  await userEvent.click(screen.getByRole('button', { name: 'Deshacer pase de Banco a Efectivo' }))
  expect(await within(list()).findByText('S/ 2,300.00')).toBeInTheDocument()
})

test('avisa si se pasa más de lo que hay, y elegir la misma cuenta las intercambia', async () => {
  const ctx = await setupDb()
  await ctx.repo.startAccounts(START, TEST_TODAY)
  renderWith(ctx, <Accounts />)
  await userEvent.click(await screen.findByRole('button', { name: 'Pasar dinero' }))
  const [desde, hacia] = [screen.getByLabelText<HTMLSelectElement>('Desde'), screen.getByLabelText<HTMLSelectElement>('Hacia')]
  const [banco, efectivo] = [desde.value, hacia.value]
  await userEvent.selectOptions(desde, efectivo)
  expect(hacia.value).toBe(banco)
  await userEvent.type(screen.getByLabelText('Monto'), '181')
  expect(screen.getByText(/Es más de lo que figura en Efectivo/)).toBeInTheDocument()
})

test('corregir saldo, cambiar la principal y eliminar', async () => {
  const ctx = await setupDb()
  await ctx.repo.startAccounts(START, TEST_TODAY)
  renderWith(ctx, <Accounts />)
  await userEvent.click(await screen.findByRole('button', { name: 'Corregir saldo de Yape' }))
  const box = screen.getByLabelText('¿Cuánto hay hoy en Yape?')
  await userEvent.clear(box)
  await userEvent.type(box, '0{enter}')
  expect(await within(list()).findByText('S/ 0.00')).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Editar Yape' }))
  await userEvent.click(screen.getByRole('checkbox'))
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
  expect(await screen.findByText('Billetera · Principal')).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Editar Banco' }))
  await userEvent.click(screen.getByRole('button', { name: 'Eliminar' }))
  await userEvent.click(screen.getByRole('button', { name: 'Sí, eliminar' }))
  expect(await within(await total()).findByText('S/ 180.00')).toBeInTheDocument()
})

test('no deja repetir el nombre de una cuenta', async () => {
  const ctx = await setupDb()
  await ctx.repo.startAccounts(START, TEST_TODAY)
  renderWith(ctx, <Accounts />)
  await userEvent.click(await screen.findByRole('button', { name: 'Nueva cuenta' }))
  await userEvent.type(screen.getByLabelText('Nombre'), 'yape')
  expect(screen.getByRole('alert')).toHaveTextContent('Ya tienes una cuenta con ese nombre.')
  await userEvent.click(screen.getByRole('button', { name: 'Guardar cuenta' }))
  expect(await ctx.repo.all('accounts')).toHaveLength(3)
})

test('"con Yape" descuenta de Yape y dice cuánto queda', async () => {
  const ctx = await setupDb()
  await ctx.repo.startAccounts(START, TEST_TODAY)
  renderWith(ctx, <QuickEntry />)
  await userEvent.type(screen.getByRole('textbox', { name: /qué gastaste/i }), '50 soles en comida con Yape{enter}')
  expect(await screen.findByRole('button', { name: 'Yape' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByLabelText(/Descripción/)).toHaveValue('comida')
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Guardado. Llevas S/ 50.00 en Comida este mes. Yape: S/ 45.00.')
})

test('sin decir con qué, va a la principal y se puede cambiar con un toque', async () => {
  const ctx = await setupDb()
  await ctx.repo.startAccounts(START, TEST_TODAY)
  renderWith(ctx, <QuickEntry />)
  await userEvent.type(screen.getByRole('textbox', { name: /qué gastaste/i }), '50 soles en comida{enter}')
  expect(await screen.findByRole('button', { name: 'Efectivo' })).toHaveAttribute('aria-pressed', 'true')
  await userEvent.click(screen.getByRole('button', { name: 'Banco' }))
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Banco: S/ 2,250.00.')
})

test('al marcar un pago pregunta con qué se pagó solo si hay varias cuentas', async () => {
  const ctx = await setupDb()
  await seedScenario(ctx)
  await ctx.repo.startAccounts(START, TEST_TODAY)
  renderWith(ctx, <Bills />)
  await userEvent.click(await screen.findByRole('button', { name: 'Marcar pagado' }))
  await userEvent.click(within(screen.getByRole('group', { name: /Con qué pagaste Pensión colegio/ })).getByRole('button', { name: 'Banco' }))
  expect(await screen.findByText('Pagados recientemente')).toBeInTheDocument()
  const banco = (await ctx.repo.all<Account>('accounts')).find(a => a.name === 'Banco')!
  expect((await ctx.repo.all<Movement>('movements')).find(m => m.billId)!.accountId).toBe(banco.id)
})

test('Inicio invita a empezar y luego muestra los saldos', async () => {
  const ctx = await setupDb()
  const { unmount } = renderWith(ctx, <Dashboard />)
  expect(await screen.findByLabelText('Dónde está tu dinero')).toHaveTextContent('Dinos cuánto tienes')
  unmount()
  await ctx.repo.startAccounts({ ...START, card: 30000 }, TEST_TODAY)
  renderWith(ctx, <Dashboard />)
  const items = within(await screen.findByLabelText('Dónde está tu dinero')).getAllByRole('listitem')
  expect(items.map(i => i.textContent)).toEqual(['EfectivoS/ 180.00', 'BancoS/ 2,300.00', 'YapeS/ 95.00', 'Tarjeta de créditoDebes S/ 300.00', 'Tienes en totalS/ 2,575.00'])
})
