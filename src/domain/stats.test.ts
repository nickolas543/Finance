import { categoryBreakdown, periodSummary, monthlyExpenses, changePct } from './stats'
import { mkCat, mkMov } from '../test/factories'
import type { Period } from './dates'

const dic2026: Period = { kind: 'month', year: 2026, index: 12 }
const names = ['Comida', 'Casa y servicios', 'Transporte', 'Salud', 'Otros']
const cats = names.map(name => mkCat({ name }))
const ms2500 = [90000, 70000, 40000, 30000, 20000].map((c, i) => mkMov({ amountCents: c, categoryId: `cat-${names[i]}` }))

test('porcentajes del informe', () => {
  const rows = categoryBreakdown(ms2500, cats, dic2026)
  expect(rows.map(r => [r.name, r.pct])).toEqual([['Comida', 36], ['Casa y servicios', 28], ['Transporte', 16], ['Salud', 12], ['Otros', 8]])
  expect(rows[0].cents).toBe(90000)
})

test('suman exactamente 100 con tercios', () => {
  const tres = names.slice(0, 3).map(nm => mkMov({ amountCents: 10000, categoryId: `cat-${nm}` }))
  const rows = categoryBreakdown(tres, cats, dic2026)
  expect(rows.reduce((a, r) => a + r.pct, 0)).toBeCloseTo(100, 10)
  expect(rows.map(r => r.pct).sort()).toEqual([33.3, 33.3, 33.4])
})

test('agrupa en Otras más allá de maxRows', () => {
  const cats12 = Array.from({ length: 12 }, (_, i) => mkCat({ name: `C${i}` }))
  const ms = cats12.map((c, i) => mkMov({ amountCents: (12 - i) * 1000, categoryId: c.id }))
  const rows = categoryBreakdown(ms, cats12, dic2026, { maxRows: 8 })
  expect(rows).toHaveLength(8)
  expect(rows[7]).toMatchObject({ categoryId: 'other', name: 'Otras', cents: (5 + 4 + 3 + 2 + 1) * 1000 })
})

test('ignora borrados, ingresos y fuera de periodo', () => {
  const ms = [
    mkMov({ amountCents: 1000, categoryId: 'cat-Comida' }),
    mkMov({ amountCents: 5000, categoryId: 'cat-Comida', deletedAt: '2026-12-11' }),
    mkMov({ amountCents: 5000, categoryId: 'cat-Comida', kind: 'income' }),
    mkMov({ amountCents: 5000, categoryId: 'cat-Comida', date: '2026-11-30' }),
  ]
  expect(categoryBreakdown(ms, cats, dic2026).map(r => r.cents)).toEqual([1000])
})

test('compara con el periodo anterior', () => {
  const ms = [
    mkMov({ amountCents: 12000, categoryId: 'cat-Comida' }),
    mkMov({ amountCents: 10000, categoryId: 'cat-Comida', date: '2026-11-15' }),
    mkMov({ amountCents: 3000, categoryId: 'cat-Salud' }),
  ]
  const rows = categoryBreakdown(ms, cats, dic2026)
  expect(rows[0]).toMatchObject({ prevCents: 10000, changePct: 20 })
  expect(rows[1]).toMatchObject({ prevCents: 0, changePct: null })
})

test('changePct', () => {
  expect(changePct(1200, 1000)).toBe(20)
  expect(changePct(800, 1000)).toBe(-20)
  expect(changePct(500, 0)).toBeNull()
})

test('periodSummary', () => {
  const ms = [mkMov({ amountCents: 300000, categoryId: 'x', kind: 'income' }), ...ms2500]
  expect(periodSummary(ms, dic2026)).toEqual({ incomeCents: 300000, expenseCents: 250000, balanceCents: 50000 })
})

test('monthlyExpenses devuelve 6 meses con ceros', () => {
  const r = monthlyExpenses([mkMov({ amountCents: 700, categoryId: 'x', date: '2026-09-02' })], dic2026, 6)
  expect(r).toHaveLength(6)
  expect(r.map(x => x.cents)).toEqual([0, 0, 700, 0, 0, 0])
})
