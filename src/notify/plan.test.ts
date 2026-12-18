import { dueToday, reminderKey, schedulePlan } from './plan'
import type { Bill } from '../domain/types'

const bill = (id: string, dueDate: string, status: Bill['status'] = 'pending'): Bill =>
  ({ id, concept: `Pago ${id}`, amountCents: 85000, categoryId: 'c', dueDate, recurrence: 'monthly', anchorDay: 19, remindDays: [3, 1, 0], status, deletedAt: null } as Bill)

test('avisa hoy solo lo que toca y no repite lo ya mostrado', () => {
  const bills = [bill('a', '2026-12-20'), bill('b', '2026-12-18'), bill('c', '2026-12-25'), bill('d', '2026-12-17', 'paid')]
  const first = dueToday(bills, '2026-12-17', new Set())
  expect(first.map(r => r.text)).toEqual(['En 3 días vence Pago a · S/ 850.00', 'Mañana vence Pago b · S/ 850.00'])
  const again = dueToday(bills, '2026-12-17', new Set([reminderKey(first[0].bill, first[0].daysLeft)]))
  expect(again.map(r => r.bill.id)).toEqual(['b'])
})

test('programa a las 8:00 de Lima y omite horas pasadas', () => {
  const bills = [bill('a', '2026-12-20')]
  const plan = schedulePlan(bills, '2026-12-17', new Date('2026-12-17T15:00:00Z'))
  expect(plan.map(p => p.at.toISOString())).toEqual(['2026-12-19T13:00:00.000Z', '2026-12-20T13:00:00.000Z'])
  expect(plan[0].body).toBe('Mañana vence Pago a · S/ 850.00')
  const early = schedulePlan(bills, '2026-12-17', new Date('2026-12-17T10:00:00Z'))
  expect(early).toHaveLength(3)
  expect(new Set(early.map(p => p.id)).size).toBe(3)
})
