import { createRemoteParse } from './remoteParse'
import { seedCategories } from '../domain/seed'

const cats = seedCategories('h1', 'x')

test('mapea nombre de categoría a id y da confianza 0.9', async () => {
  const invoke = vi.fn(async () => ({ result: { kind: 'expense' as const, amountCents: 2500, category: 'Comida', description: 'ceviche', date: '2026-12-17' } }))
  const parse = createRemoteParse(invoke)
  const r = await parse('veinticinco del ceviche', cats, '2026-12-17')
  expect(r).toMatchObject({ kind: 'expense', amountCents: 2500, description: 'ceviche', confidence: 0.9 })
  expect(cats.find(c => c.id === r!.categoryId)!.name).toBe('Comida')
  expect(invoke).toHaveBeenCalledWith({ text: 'veinticinco del ceviche', today: '2026-12-17', categories: cats.map(c => c.name) })
})

test('resultado nulo o error → null', async () => {
  expect(await createRemoteParse(async () => ({ result: null }))('x', cats, '2026-12-17')).toBeNull()
  expect(await createRemoteParse(async () => { throw new Error('boom') })('x', cats, '2026-12-17')).toBeNull()
})

test('se rinde a los 5 segundos', async () => {
  vi.useFakeTimers()
  const p = createRemoteParse(() => new Promise(() => {}))('x', cats, '2026-12-17')
  await vi.advanceTimersByTimeAsync(5000)
  expect(await p).toBeNull()
  vi.useRealTimers()
})
