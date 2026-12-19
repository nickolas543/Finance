import { budgetOf, budgetRows, budgetTotal, leftText, usualMonthly } from './budget'
import type { Period } from './dates'
import type { Category, Movement } from './types'

const DEC: Period = { kind: 'month', year: 2026, index: 12 }
const base = { householdId: 'h', createdAt: '', updatedAt: '', deletedAt: null }
const cat = (id: string, budgetCents?: number | null, kind: Category['kind'] = 'expense'): Category => ({ ...base, id, name: id, icon: '•', color: '#000', kind, keywords: [], budgetCents })
let n = 0
const mov = (categoryId: string, amountCents: number, date = '2026-12-10', extra: Partial<Movement> = {}): Movement => ({
  ...base, id: `m${n++}`, kind: 'expense', amountCents, date, categoryId, accountId: 'a', description: '', rawText: null, source: 'quick', debtPaymentId: null, billId: null, ...extra,
})

test('sin límite, o en categorías de ingreso, no hay presupuesto', () => {
  expect(budgetOf([], cat('comida'), DEC)).toBeNull()
  expect(budgetOf([], cat('comida', null), DEC)).toBeNull()
  expect(budgetOf([], cat('sueldo', 1000, 'income'), DEC)).toBeNull()
})

test.each([
  [0, 0, 'ok', 'Te quedan S/ 600.00'],
  [47999, 79, 'ok', 'Te quedan S/ 120.01'],
  [48000, 80, 'near', 'Te quedan S/ 120.00'],
  [59999, 99, 'near', 'Te quedan S/ 0.01'],
  [60000, 100, 'near', 'Llegaste justo al límite'],
  [60001, 100, 'over', 'Te pasaste por S/ 0.01'],
  [90000, 150, 'over', 'Te pasaste por S/ 300.00'],
])('gasto de %i céntimos sobre 60000', (spent, pct, level, text) => {
  const r = budgetOf(spent ? [mov('comida', spent)] : [], cat('comida', 60000), DEC)!
  expect(r).toMatchObject({ pct, level })
  expect(leftText(r)).toBe(text)
})

test('solo cuenta gastos vivos de este mes y de esa categoría', () => {
  const ms = [
    mov('comida', 100, '2026-12-01'), mov('comida', 200, '2026-12-31'),
    mov('comida', 999, '2026-11-30'), mov('comida', 999, '2027-01-01'),
    mov('comida', 999, '2026-12-10', { deletedAt: 'x' }), mov('otra', 999),
  ]
  expect(budgetOf(ms, cat('comida', 1000), DEC)!.spentCents).toBe(300)
})

test('ordena por lo más cercano al límite y suma el total', () => {
  const rows = budgetRows([mov('a', 100), mov('b', 900)], [cat('a', 1000), cat('b', 1000), cat('c', 500), cat('d')], DEC)
  expect(rows.map(r => r.category.id)).toEqual(['b', 'a', 'c'])
  expect(budgetTotal(rows)).toMatchObject({ spentCents: 1000, budgetCents: 2500, pct: 40, level: 'ok' })
  expect(budgetTotal([])).toBeNull()
})

test('gasto habitual: promedio de los meses anteriores con gasto, sin contar el actual', () => {
  const ms = [mov('comida', 50000, '2026-11-05'), mov('comida', 40500, '2026-10-05'), mov('comida', 900000, '2026-12-05'), mov('comida', 900000, '2026-08-05')]
  expect(usualMonthly(ms, 'comida', DEC)).toBe(46000)
  expect(usualMonthly([], 'comida', DEC)).toBeNull()
})
