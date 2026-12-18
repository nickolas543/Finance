import { debtBalance, debtStatus, debtProgressPct, paymentToMovement, totalDebt } from './debts'
import { mkDebt, mkPay } from '../test/factories'

const d1000 = mkDebt({ id: 'd1' })
const dMeDeben = mkDebt({ id: 'd2', direction: 'owed_to_me', counterparty: 'Tío Juan', originalCents: 50000 })
const p300 = mkPay({ debtId: 'd1', amountCents: 30000 })
const p1000 = mkPay({ debtId: 'd1', amountCents: 100000 })

test('abono reduce saldo y progreso', () => {
  expect(debtBalance(d1000, [p300])).toBe(70000)
  expect(debtProgressPct(d1000, [p300])).toBe(30)
})

test('solo cuenta abonos de esa deuda y no borrados', () => {
  expect(debtBalance(d1000, [p300, mkPay({ debtId: 'otra', amountCents: 5000 }), mkPay({ debtId: 'd1', amountCents: 5000, deletedAt: 'x' })])).toBe(70000)
})

test('estados', () => {
  expect(debtStatus(d1000, [p300], '2026-12-01')).toBe('vigente')
  expect(debtStatus(d1000, [p300], '2027-02-01')).toBe('vencida')
  expect(debtStatus(d1000, [p1000], '2027-02-01')).toBe('pagada')
  expect(debtStatus(mkDebt({ dueDate: null }), [], '2030-01-01')).toBe('vigente')
})

test('abono de "debo" es gasto en Deudas; de "me deben" es ingreso', () => {
  expect(paymentToMovement(d1000, p300, 'catDeudas', 'catOtrosIng')).toMatchObject({
    kind: 'expense', categoryId: 'catDeudas', amountCents: 30000, debtPaymentId: p300.id, date: p300.date,
    description: 'Abono a Banco',
  })
  const m = paymentToMovement(dMeDeben, mkPay({ debtId: 'd2', amountCents: 10000 }), 'catDeudas', 'catOtrosIng')
  expect(m).toMatchObject({ kind: 'income', categoryId: 'catOtrosIng', description: 'Cobro a Tío Juan' })
})

test('sobrepago no deja saldo negativo', () => expect(debtBalance(d1000, [p1000, p300])).toBe(0))

test('totalDebt separa debo y me deben, sin borradas', () => {
  expect(totalDebt([d1000, dMeDeben, mkDebt({ deletedAt: 'x' })], [p300])).toEqual({ iOweCents: 70000, owedToMeCents: 50000 })
})
