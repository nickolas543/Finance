import { summarySentences } from './insights'
import type { CategoryRow, Summary } from './stats'

const row = (name: string, cents: number, pct: number, changePct: number | null): CategoryRow =>
  ({ categoryId: name, name, icon: '', color: '', cents, pct, prevCents: 0, changePct })

const rows = [row('Universidad', 85000, 34, 2), row('Comida', 70000, 28, 18), row('Transporte', 20000, 8, -12)]
const cur: Summary = { incomeCents: 314000, expenseCents: 250000, balanceCents: 64000 }
const curNeg: Summary = { incomeCents: 238000, expenseCents: 250000, balanceCents: -12000 }
const cero: Summary = { incomeCents: 0, expenseCents: 0, balanceCents: 0 }

test('frases priorizadas', () => {
  expect(summarySentences(rows, cur, 'diciembre', 'noviembre')).toEqual([
    'Gastaste 18 % más en Comida que en noviembre.',
    'Tu mayor gasto fue Universidad: 34 % del total.',
    'En diciembre te quedan S/ 640.00 después de gastos.',
  ])
})

test('baja de gasto', () =>
  expect(summarySentences([row('Universidad', 85000, 34, 2), row('Transporte', 20000, 8, -12)], cur, 'diciembre', 'noviembre')[0])
    .toBe('Gastaste 12 % menos en Transporte que en noviembre.'))

test('cambios menores a 10 % se omiten', () =>
  expect(summarySentences([row('Universidad', 85000, 100, 2)], cur, 'diciembre', 'noviembre')).toHaveLength(2))

test('saldo negativo', () =>
  expect(summarySentences(rows, curNeg, 'diciembre', 'noviembre')[2]).toBe('En diciembre gastaste S/ 120.00 más de lo que ingresó.'))

test('sin datos', () => expect(summarySentences([], cero, 'diciembre', 'noviembre')).toEqual(['Aún no hay movimientos en diciembre.']))
