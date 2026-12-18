import { buildNotifications, limaToday, type BillRow } from './logic'

const bill = (o: Partial<BillRow>): BillRow => ({
  household_id: 'h1', concept: 'Pensión colegio', amount_cents: 85000, due_date: '2026-12-20',
  remind_days: [3, 1, 0], status: 'pending', deleted_at: null, ...o,
})

test('fecha de hoy en Lima (UTC-5)', () => {
  expect(limaToday(new Date('2026-12-18T03:00:00Z'))).toBe('2026-12-17')
  expect(limaToday(new Date('2026-12-18T13:00:00Z'))).toBe('2026-12-18')
})

test('un aviso por hogar, solo con pagos en sus días de recordatorio', () => {
  const out = buildNotifications([
    bill({}),
    bill({ concept: 'Internet', amount_cents: 12000, due_date: '2026-12-17' }),
    bill({ concept: 'Luz', due_date: '2026-12-21' }),
    bill({ concept: 'Pagado', due_date: '2026-12-17', status: 'paid' }),
    bill({ concept: 'Borrado', due_date: '2026-12-17', deleted_at: '2026-12-01T00:00:00Z' }),
    bill({ household_id: 'h2', concept: 'Celular', amount_cents: 5990, due_date: '2026-12-18' }),
  ], '2026-12-17')
  expect(out).toEqual([
    { householdId: 'h1', title: '2 pagos por vencer', body: 'Hoy vence Internet · S/ 120.00\nEn 3 días vence Pensión colegio · S/ 850.00' },
    { householdId: 'h2', title: 'Pago por vencer', body: 'Mañana vence Celular · S/ 59.90' },
  ])
})
