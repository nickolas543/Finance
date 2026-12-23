import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { exportCsv } from '../../data/exportCsv'
import type { Goal, GoalDeposit, Movement } from '../../domain/types'
import { renderWith, seedScenario, setupDb, TEST_TODAY } from '../../test/render'
import { Dashboard } from './Dashboard'
import { Goals } from './Goals'

type Ctx = Awaited<ReturnType<typeof setupDb>>
const START = { cash: 20000, bank: 230000, wallet: null, card: null } // S/ 2,500
const uni = (ctx: Ctx, p: Partial<Goal> = {}) =>
  ctx.repo.put<Goal>('goals', { name: 'Universidad', targetCents: 300000, initialCents: 0, dueDate: '2027-03-15', ...p })
const put = (ctx: Ctx, goalId: string, amountCents: number) => ctx.repo.put<GoalDeposit>('goalDeposits', { goalId, amountCents, date: TEST_TODAY })
const card = () => screen.findByRole('article', { name: 'Universidad' })

test('crear una meta dice cuánto separar al mes', async () => {
  const ctx = await setupDb()
  renderWith(ctx, <Goals />)
  await userEvent.click(await screen.findByRole('button', { name: 'Nueva meta' }))
  const save = screen.getByRole('button', { name: 'Guardar meta' })
  await userEvent.click(save)
  expect(screen.getByRole('alert')).toHaveTextContent('Falta decir para qué ahorras.')
  await userEvent.type(screen.getByLabelText('¿Para qué ahorras?'), 'Universidad')
  await userEvent.type(screen.getByLabelText('¿Cuánto necesitas?'), '3000')
  await userEvent.type(screen.getByLabelText(/Para cuándo/), '2027-03-15')
  await userEvent.type(screen.getByLabelText(/ya tienes guardado/), 'abc')
  await userEvent.click(save)
  expect(screen.getByRole('alert')).toHaveTextContent('Falta el monto.')
  expect(await ctx.repo.all('goals')).toHaveLength(0)
  await userEvent.clear(screen.getByLabelText(/ya tienes guardado/))
  await userEvent.type(screen.getByLabelText(/ya tienes guardado/), '600')
  await userEvent.click(save)
  expect(await card()).toHaveTextContent('S/ 600.00 de S/ 3,000.00')
  expect(await card()).toHaveTextContent('Separa S/ 800.00 al mes para llegar.')
  expect(await card()).toHaveTextContent('Para el 15 de marzo de 2027')
})

test('separar lo del mes con un toque, sin crear un gasto, y deshacerlo', async () => {
  const ctx = await setupDb()
  await ctx.repo.startAccounts(START, TEST_TODAY)
  await uni(ctx)
  renderWith(ctx, <Goals />)
  await userEvent.click(await screen.findByRole('button', { name: 'Separar dinero para Universidad' }))
  expect(await card()).toHaveTextContent('Hoy puedes gastar S/ 2,500.00.')
  await userEvent.click(screen.getByRole('button', { name: 'Lo de este mes: S/ 1,000.00' }))
  expect(await card()).toHaveTextContent('te quedarían S/ 1,500.00')
  await userEvent.click(screen.getByRole('button', { name: 'Separar' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Separaste S/ 1,000.00 para Universidad.')
  expect(await within(await card()).findByText('Ya separaste lo de este mes.')).toBeInTheDocument()
  expect(await ctx.repo.all<Movement>('movements')).toHaveLength(0)
  await userEvent.click(screen.getByRole('button', { name: 'Ver aportes (1)' }))
  await userEvent.click(screen.getByRole('button', { name: /^Deshacer S\/\s1,000.00/ }))
  expect(await within(await card()).findByText(/Separa S\/\s1,000.00 al mes/)).toBeInTheDocument()
})

test('avisa si separa más de lo que puede gastar, y no deja sacar más de lo que hay', async () => {
  const ctx = await setupDb()
  await ctx.repo.startAccounts(START, TEST_TODAY)
  await put(ctx, (await uni(ctx)).id, 30000)
  renderWith(ctx, <Goals />)
  await userEvent.click(await screen.findByRole('button', { name: 'Separar dinero para Universidad' }))
  await userEvent.type(screen.getByLabelText('¿Cuánto separas?'), '2300')
  expect(await card()).toHaveTextContent('Es más de lo que puedes gastar hoy (S/ 2,200.00).')
  await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
  await userEvent.click(screen.getByRole('button', { name: 'Sacar dinero de Universidad' }))
  await userEvent.type(screen.getByLabelText('¿Cuánto sacas?'), '301')
  expect(screen.getByRole('alert')).toHaveTextContent('Solo tienes S/ 300.00 en esta meta.')
  await userEvent.click(screen.getByRole('button', { name: 'Sacar' }))
  expect(await ctx.repo.all('goalDeposits')).toHaveLength(1)
  await userEvent.clear(screen.getByLabelText('¿Cuánto sacas?'))
  await userEvent.type(screen.getByLabelText('¿Cuánto sacas?'), '100{enter}')
  expect(await screen.findByRole('status')).toHaveTextContent('Sacaste S/ 100.00 de Universidad.')
  expect(await within(await card()).findByText('S/ 200.00')).toBeInTheDocument()
})

test('editar conserva lo separado; terminar pide confirmación', async () => {
  const ctx = await setupDb()
  await put(ctx, (await uni(ctx, { initialCents: 5000 })).id, 10000)
  renderWith(ctx, <Goals />)
  await userEvent.click(await screen.findByRole('button', { name: 'Editar Universidad' }))
  await userEvent.clear(screen.getByLabelText('¿Cuánto necesitas?'))
  await userEvent.type(screen.getByLabelText('¿Cuánto necesitas?'), '150')
  await userEvent.click(screen.getByRole('button', { name: 'Guardar meta' }))
  expect(await within(await card()).findByText('Cumplida')).toBeInTheDocument()
  expect(await card()).toHaveTextContent('S/ 150.00 de S/ 150.00')
  await userEvent.click(screen.getByRole('button', { name: 'Terminar Universidad' }))
  expect(await card()).toHaveTextContent('Los S/ 150.00 vuelven a contar')
  await userEvent.click(screen.getByRole('button', { name: 'Sí, terminar' }))
  expect(await screen.findByText(/Ponle nombre y monto/)).toBeInTheDocument()
})

test('Inicio descuenta lo separado, y al terminar la meta vuelve', async () => {
  const ctx = await setupDb()
  await ctx.repo.startAccounts(START, TEST_TODAY)
  const g = await uni(ctx)
  await put(ctx, g.id, 100000)
  renderWith(ctx, <Dashboard />)
  const spend = await screen.findByLabelText('Cuánto puedes gastar')
  expect(spend).toHaveTextContent('Puedes gastarS/ 1,500.00')
  expect(spend).toHaveTextContent('Separado para metas−S/ 1,000.00')
  expect(screen.getByLabelText('Metas de ahorro')).toHaveTextContent('Universidad33 %')
  await ctx.repo.softDelete('goals', g.id)
  await waitFor(() => expect(spend).toHaveTextContent('Puedes gastarS/ 2,500.00'))
  expect(spend).not.toHaveTextContent('Separado para metas')
  expect(screen.getByLabelText('Metas de ahorro')).toHaveTextContent('Crear')
})

test('sin cuentas solo descuenta lo separado este mes', async () => {
  const ctx = await setupDb()
  await seedScenario(ctx) // quedan S/ 500 y falta pagar S/ 850
  const g = await uni(ctx, { initialCents: 90000 })
  await put(ctx, g.id, 10000)
  renderWith(ctx, <Dashboard />)
  const spend = await screen.findByLabelText('Cuánto puedes gastar')
  expect(spend).toHaveTextContent('Te falta para tus pagos y metasS/ 450.00')
  expect(spend).toHaveTextContent('Separado para metas−S/ 100.00')
})

test('el CSV incluye las metas y sus aportes', async () => {
  const ctx = await setupDb()
  const g = await uni(ctx)
  await put(ctx, g.id, 100000)
  await put(ctx, g.id, -20000)
  const csv = await exportCsv(ctx.repo)
  expect(csv).toContain('Meta de ahorro,2027-03-15,,,Universidad,3000.00,2200.00,')
  expect(csv).toContain('Aporte a meta,2026-12-17,Separado,,Universidad,1000.00,,')
  expect(csv).toContain('Aporte a meta,2026-12-17,Sacado,,Universidad,200.00,,')
})
