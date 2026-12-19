import { debtAsOf, indicators, reportColumns, reportRows } from './report'
import type { Category, Debt, DebtPayment, Movement } from './types'

const mov = (categoryId: string, amountCents: number, date: string, kind: 'income' | 'expense' = 'expense') =>
  ({ categoryId, amountCents, date, kind, deletedAt: null }) as Movement
const cats = ['a', 'b', 'c'].map(id => ({ id, name: id.toUpperCase() }) as Category)
const DEC = { kind: 'month', year: 2026, index: 12 } as const

test('columnas según el tipo de periodo', () => {
  expect(reportColumns({ kind: 'month', year: 2026, index: 1 }).map(c => c.label)).toEqual(['Noviembre', 'Diciembre', 'Enero'])
  expect(reportColumns({ kind: 'quarter', year: 2026, index: 2 }).map(c => c.label)).toEqual(['Abril', 'Mayo', 'Junio'])
  expect(reportColumns({ kind: 'year', year: 2026, index: 1 })).toHaveLength(4)
})

test('filas por categoría con el resto en "Otras", sin perder montos', () => {
  const ms = [mov('a', 500, '2026-12-01'), mov('b', 300, '2026-11-01'), mov('c', 200, '2026-12-02'), mov('c', 50, '2026-10-31'), mov('a', 999, '2026-09-30'), mov('a', 999, '2026-12-01', 'income')]
  expect(reportRows(ms, cats, reportColumns(DEC), 'expense', 2)).toEqual([
    { id: 'a', name: 'A', cents: [0, 0, 500] },
    { id: 'other', name: 'Otras', cents: [50, 300, 200] },
  ])
})

const debt = { id: 'd', direction: 'i_owe', originalCents: 1000, startDate: '2026-11-15', deletedAt: null } as Debt
const pay = { debtId: 'd', amountCents: 400, date: '2026-12-05', deletedAt: null } as DebtPayment

test('la deuda al cierre respeta las fechas', () => {
  expect(['2026-10-31', '2026-11-30', '2026-12-31'].map(d => debtAsOf([debt], [pay], d))).toEqual([0, 1000, 600])
})

test('indicadores: porcentajes sobre ingresos y promedio por los días transcurridos', () => {
  const ms = [mov('a', 10000, '2026-12-01', 'income'), mov('a', 4000, '2026-12-02')]
  expect(indicators(ms, [debt], [pay], DEC, '2026-12-10')).toMatchObject({ spentPct: 40, savedPct: 60, perDayCents: 400, debtCents: 600 })
  expect(indicators([], [], [], DEC, '2026-12-10')).toMatchObject({ spentPct: null, savedPct: null, perDayCents: 0 })
})
