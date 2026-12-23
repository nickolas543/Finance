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

test('sin categoría, Guardar dice qué falta y no guarda nada', async () => {
  const ctx = await setupDb()
  renderWith(ctx, <QuickEntry />)
  await userEvent.type(box(), '80 regalo{enter}')
  expect(await screen.findByText('S/ 80.00')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
  expect(screen.getByRole('alert')).toHaveTextContent('Falta elegir la categoría')
  expect(await ctx.repo.all('movements')).toHaveLength(0)
  await userEvent.click(screen.getByRole('button', { name: /Otros$/ }))
  expect(screen.queryByRole('alert')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
  expect(await screen.findByText(/llevas S\/ 80.00 en Otros/i)).toBeInTheDocument()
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

test('enviar la casilla vacía explica qué escribir', async () => {
  const ctx = await setupDb()
  renderWith(ctx, <QuickEntry />)
  await userEvent.click(screen.getByRole('button', { name: 'Interpretar' }))
  expect(screen.getByRole('alert')).toHaveTextContent('Escribe primero cuánto y en qué')
})

test('se puede llenar paso a paso, sin escribir ninguna frase', async () => {
  const ctx = await setupDb()
  renderWith(ctx, <QuickEntry />)
  await userEvent.click(await screen.findByRole('button', { name: 'Anotar un gasto' }))
  await userEvent.type(screen.getByLabelText('Monto'), '15')
  await userEvent.click(screen.getByRole('button', { name: 'Comida' }))
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
  await screen.findByText(/llevas S\/ 15.00 en Comida/i)
  expect(await ctx.repo.all<Movement>('movements')).toMatchObject([{ amountCents: 1500, rawText: null, source: 'form', description: 'Comida' }])
})

describe('dólares', () => {
  const reply = (pen: number) => vi.fn(async () => ({ json: async () => ({ usd: { pen } }) }))
  afterEach(() => vi.unstubAllGlobals())

  test('convierte con el cambio del día y guarda los dos montos', async () => {
    const fetched = reply(3.4794)
    vi.stubGlobal('fetch', fetched)
    const ctx = await setupDb()
    renderWith(ctx, <QuickEntry />)
    await userEvent.type(box(), '20 dólares taxi{enter}')
    expect(await screen.findByText('US$ 20.00')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText(/Tipo de cambio/)).toHaveValue('3.479'))
    expect(screen.getByText('S/ 69.58')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await screen.findByText(/llevas S\/ 69.58 en Transporte/i)
    expect(await ctx.repo.all<Movement>('movements')).toMatchObject([{ amountCents: 6958, usdCents: 2000, rawText: '20 dólares taxi' }])
    expect(fetched).toHaveBeenCalledTimes(1)
  })

  test('sin internet pide el cambio y recuerda el que se escribió', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    const ctx = await setupDb()
    renderWith(ctx, <QuickEntry />)
    await userEvent.type(box(), '$10 comida{enter}')
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Falta el tipo de cambio')
    await userEvent.type(screen.getByLabelText(/Tipo de cambio/), '3,5')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await screen.findByText(/llevas S\/ 35.00 en Comida/i)
    await userEvent.type(box(), '20 usd comida{enter}')
    await waitFor(() => expect(screen.getByLabelText(/Tipo de cambio/)).toHaveValue('3.5'))
  })

  test('si el cambio viene en camino, Guardar lo dice y después deja guardar', async () => {
    const ctx = await setupDb()
    let arrive = () => {}
    vi.stubGlobal('fetch', vi.fn(() => new Promise(done => { arrive = () => done({ json: async () => ({ usd: { pen: 3.5 } }) }) })))
    renderWith(ctx, <QuickEntry />)
    await userEvent.type(box(), '20 dólares taxi{enter}')
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Estamos buscando el tipo de cambio')
    expect(await ctx.repo.all('movements')).toHaveLength(0)
    arrive()
    expect(await screen.findByText('S/ 70.00')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(async () => expect(await ctx.repo.all('movements')).toMatchObject([{ amountCents: 7000, usdCents: 2000 }]))
  })

  test('un gasto en soles no lleva el campo de dólares', async () => {
    const ctx = await setupDb()
    renderWith(ctx, <QuickEntry />)
    await userEvent.type(box(), '50 soles comida{enter}')
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }))
    await screen.findByText(/llevas/i)
    expect((await ctx.repo.all<Movement>('movements'))[0]).not.toHaveProperty('usdCents')
  })
})
