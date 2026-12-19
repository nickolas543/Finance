import { planOf } from './access'

const now = new Date('2026-12-18T15:00:00Z')
test.each([
  ['prueba vigente', { trialEndsAt: '2026-12-28T15:00:00Z', paidUntil: null }, 'trial', 10],
  ['prueba vencida', { trialEndsAt: '2026-12-18T14:59:00Z', paidUntil: null }, 'expired', 0],
  ['pagó', { trialEndsAt: '2026-12-01T00:00:00Z', paidUntil: '2027-01-17T15:00:00Z' }, 'paid', 30],
  ['pago vencido', { trialEndsAt: '2026-01-01T00:00:00Z', paidUntil: '2026-12-01T00:00:00Z' }, 'expired', 0],
  ['pago único', { trialEndsAt: '2026-12-28T15:00:00Z', paidUntil: '2126-12-04T15:00:00Z' }, 'free', undefined],
  ['cortesía', { trialEndsAt: '2026-01-01T00:00:00Z', paidUntil: '2099-12-31T00:00:00Z' }, 'free', undefined],
])('%s', (_, access, kind, days) => {
  const p = planOf(access, now)
  expect(p.kind).toBe(kind)
  if (days !== undefined) expect(p.daysLeft).toBe(days)
})
