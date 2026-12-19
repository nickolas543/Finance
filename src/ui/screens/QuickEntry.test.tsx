import { useNavigate } from 'react-router'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QuickEntry } from './QuickEntry'
import { renderWith, setupDb } from '../../test/render'
import type { Category, Movement } from '../../domain/types'

const box = () => screen.getByRole('textbox', { name: /qué gastaste/i })

test('escribir, confirmar y ver total del mes', async () => {
  const ctx = await setupDb()
  renderWith(ctx, <QuickEntry />)
  await userEvent.type(box(), '50 soles comida{enter}')
  expect(await screen.findByText('S/ 50.00')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Comida/ })).toHaveAttribute('aria-pressed', 'true')
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
  expect(await screen.findByText(/llevas S\/ 50.00 en Comida este mes/i)).toBeInTheDocument()
  const ms = await ctx.repo.all<Movement>('movements')
  expect(ms).toMatchObject([{ amountCents: 5000, rawText: '50 soles comida', source: 'quick', date: '2026-12-17' }])
  expect(box()).toHaveValue('')
})

test('sin categoría muestra botones y Guardar deshabilitado', async () => {
  const ctx = await setupDb()
  renderWith(ctx, <QuickEntry />)
  await userEvent.type(box(), '80 regalo{enter}')
  expect(await screen.findByText('S/ 80.00')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled()
  await userEvent.click(screen.getByRole('button', { name: /Otros$/ }))
  expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled()
})

test('corregir categoría aprende la palabra', async () => {
  const ctx = await setupDb()
  renderWith(ctx, <QuickEntry />)
  await userEvent.type(box(), 'cevichería 40{enter}')
  await userEvent.click(await screen.findByRole('button', { name: /Comida/ }))
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
  await screen.findByText(/llevas/i)
  expect((await ctx.cat('Comida')).keywords).toContain('cevicheria')
})

test('ingreso muestra categorías de ingreso', async () => {
  const ctx = await setupDb()
  renderWith(ctx, <QuickEntry />)
  await userEvent.type(box(), 'me pagaron el sueldo 3500{enter}')
  expect(await screen.findByRole('button', { name: /Sueldo/ })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.queryByRole('button', { name: /Comida/ })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
  expect(await screen.findByText(/ingreso de S\/ 3,500.00 en Sueldo/i)).toBeInTheDocument()
})

test('usa la IA solo cuando la confianza es baja', async () => {
  const ctx = await setupDb()
  const comida = await ctx.cat('Comida')
  const remote = vi.fn(async () => ({ kind: 'expense' as const, amountCents: 2500, categoryId: comida.id, description: 'ceviche', date: '2026-12-17', confidence: 0.9 }))
  renderWith(ctx, <QuickEntry remoteParse={remote} />)
  await userEvent.type(box(), 'veinticinco del ceviche con los patas{enter}')
  await waitFor(() => expect(remote).toHaveBeenCalledTimes(1))
  expect(await screen.findByRole('button', { name: /Comida/ })).toHaveAttribute('aria-pressed', 'true')
  await userEvent.clear(box())
  await userEvent.type(box(), '50 soles comida{enter}')
  await screen.findByText('S/ 50.00')
  expect(remote).toHaveBeenCalledTimes(1)
})

test('sin soporte de voz no muestra micrófono', async () => {
  const ctx = await setupDb()
  renderWith(ctx, <QuickEntry />)
  expect(screen.queryByRole('button', { name: /dictar/i })).toBeNull()
})

test('si la frase de Inicio llega con Registrar ya abierto, no se pierde', async () => {
  const ctx = await setupDb()
  const Send = () => {
    const go = useNavigate()
    return <button type="button" onClick={() => void go('/rapido', { state: { text: 'pensión 850' } })}>enviar</button>
  }
  renderWith(ctx, <><Send /><QuickEntry /></>, '/rapido')
  await screen.findByRole('heading', { name: 'Registrar' })
  await userEvent.click(screen.getByRole('button', { name: 'enviar' }))
  expect(await screen.findByRole('button', { name: 'Guardar' })).toBeInTheDocument()
  expect(screen.getByDisplayValue('850.00')).toBeInTheDocument()
})

test('con presupuesto dice cuánto queda y avisa al pasarse', async () => {
  const ctx = await setupDb()
  await ctx.repo.put<Category>('categories', { ...(await ctx.cat('Comida')), budgetCents: 10000 })
  renderWith(ctx, <QuickEntry />)
  const spend = async (phrase: string) => {
    await userEvent.type(box(), `${phrase}{enter}`)
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }))
    return screen.findByRole('status')
  }
  expect(await spend('50 soles comida')).toHaveTextContent('Guardado. Llevas S/ 50.00 de S/ 100.00 en Comida este mes. Te quedan S/ 50.00.')
  expect(await spend('80 soles comida')).toHaveTextContent('Llevas S/ 130.00 de S/ 100.00 en Comida este mes. Te pasaste por S/ 30.00.')
})
