import { mkBill, mkDebt, mkPay } from '../test/factories'
import { spendable } from './spendable'

const TODAY = '2026-12-19' // quedan 13 días contando hoy
const bill = (dueDate: string, amountCents: number, p: Parameters<typeof mkBill>[0] = {}) =>
  mkBill({ dueDate, amountCents, anchorDay: Number(dueDate.slice(8)), recurrence: 'none', ...p })
const run = (have: number, bills = [bill('2026-12-25', 0)], debts = [] as ReturnType<typeof mkDebt>[], pays = [] as ReturnType<typeof mkPay>[], today = TODAY) =>
  spendable(have, bills, debts, pays, today)

test('resta lo que falta pagar y lo reparte entre los días que quedan', () => {
  const r = run(257500, [bill('2026-12-20', 85000), bill('2026-12-31', 25000)])
  expect(r).toMatchObject({ freeCents: 147500, daysLeft: 13, until: '2026-12-31', bills: { cents: 110000, count: 2 } })
  expect(r.perDayCents).toBe(Math.floor(147500 / 13))
})

test('cuenta atrasados; no cuenta pagados, eliminados ni los del mes siguiente', () => {
  const r = run(100000, [
    bill('2026-11-28', 1000), bill('2026-12-25', 999, { status: 'paid' }), bill('2026-12-25', 999, { deletedAt: 'x' }), bill('2027-01-01', 999),
  ])
  expect(r.bills).toEqual({ cents: 1000, count: 1 })
})

test('un pago semanal cuenta todas las veces que falta en el mes', () => {
  expect(run(100000, [bill('2026-12-20', 5000, { recurrence: 'weekly' })]).bills).toEqual({ cents: 10000, count: 2 }) // 20 y 27
})

test('un pago mensual atrasado cuenta el de antes y el de este mes', () => {
  expect(run(100000, [bill('2026-11-30', 5000, { recurrence: 'monthly' })]).bills).toEqual({ cents: 10000, count: 2 })
})

test('solo cuentan las deudas propias que vencen este mes, por lo que falta', () => {
  const due = mkDebt({ id: 'd1', originalCents: 50000, dueDate: '2026-12-30' })
  const debts = [due, mkDebt({ id: 'd2', dueDate: '2027-01-31' }), mkDebt({ id: 'd3', dueDate: null }), mkDebt({ id: 'd4', direction: 'owed_to_me', dueDate: '2026-12-30' })]
  expect(run(100000, [], debts, [mkPay({ debtId: 'd1', amountCents: 20000 })])).toMatchObject({ debts: { cents: 30000, count: 1 }, freeCents: 70000 })
  expect(run(100000, [], [due], [mkPay({ debtId: 'd1', amountCents: 50000 })]).debts).toEqual({ cents: 0, count: 0 })
})

test('si no alcanza, queda en negativo y no hay nada por día', () => {
  expect(run(50000, [bill('2026-12-20', 85000)])).toMatchObject({ freeCents: -35000, perDayCents: 0 })
})

test('cerca de fin de mes avisa de los pagos de los primeros días del siguiente', () => {
  const bills = [bill('2027-01-03', 85000), bill('2027-01-20', 999)]
  expect(run(100000, bills).nextMonthCents).toBe(0)
  expect(run(100000, bills, [], [], '2026-12-28')).toMatchObject({ nextMonthCents: 85000, freeCents: 100000, daysLeft: 4 })
})

test('el último día del mes queda un día, sin dividir entre cero', () => {
  expect(run(10000, [], [], [], '2026-12-31')).toMatchObject({ daysLeft: 1, perDayCents: 10000 })
})
