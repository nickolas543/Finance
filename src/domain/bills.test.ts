import { markBillPaid, remindersFor, isOverdue, upcoming } from './bills'
import { mkBill } from '../test/factories'

const pension31Ene = mkBill({ id: 'b1' })
const luzUnica = mkBill({ id: 'b2', concept: 'Luz', amountCents: 12000, dueDate: '2026-01-15', recurrence: 'none', anchorDay: 15 })

test('pagar pensión mensual crea gasto y la del mes siguiente', () => {
  const r = markBillPaid(pension31Ene, '2026-01-30', 'acc')
  expect(r.paid.status).toBe('paid')
  expect(r.movement).toMatchObject({
    kind: 'expense', amountCents: 85000, date: '2026-01-30', billId: 'b1', categoryId: 'cat-Pensiones', description: 'Pensión colegio',
  })
  expect(r.next).toMatchObject({ dueDate: '2026-02-28', status: 'pending', anchorDay: 31, concept: 'Pensión colegio' })
})

test('pago único no genera siguiente', () => expect(markBillPaid(luzUnica, '2026-01-10', 'acc').next).toBeNull())

test('recordatorios 3, 1 y 0 días', () => {
  expect(remindersFor([pension31Ene], '2026-01-30').map(r => r.text)).toEqual(['Mañana vence Pensión colegio · S/ 850.00'])
  expect(remindersFor([pension31Ene], '2026-01-31')[0].text).toBe('Hoy vence Pensión colegio · S/ 850.00')
  expect(remindersFor([pension31Ene], '2026-01-28')[0].text).toBe('En 3 días vence Pensión colegio · S/ 850.00')
  expect(remindersFor([pension31Ene], '2026-01-29')).toEqual([])
})

test('no recuerda pagados ni borrados', () => {
  expect(remindersFor([mkBill({ status: 'paid' }), mkBill({ deletedAt: 'x' })], '2026-01-31')).toEqual([])
})

test('vencido', () => {
  expect(isOverdue(pension31Ene, '2026-02-01')).toBe(true)
  expect(isOverdue(pension31Ene, '2026-01-31')).toBe(false)
  expect(isOverdue(mkBill({ status: 'paid' }), '2026-02-01')).toBe(false)
})

test('upcoming ordena e incluye vencidos', () => {
  const bills = [pension31Ene, luzUnica, mkBill({ id: 'b3', dueDate: '2026-03-30' }), mkBill({ id: 'b4', dueDate: '2026-01-10' })]
  expect(upcoming(bills, '2026-01-12', 30).map(b => b.id)).toEqual(['b4', 'b2', 'b1'])
})
