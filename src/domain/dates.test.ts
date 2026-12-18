import { todayLima, periodRange, previousPeriod, periodOf, lastNMonths, nextDueDate, addDays, daysBetween } from './dates'

test('todayLima usa hora de Lima', () => {
  expect(todayLima(new Date('2026-01-01T04:30:00Z'))).toBe('2025-12-31')
  expect(todayLima(new Date('2026-01-01T05:30:00Z'))).toBe('2026-01-01')
})

test('periodRange', () => {
  expect(periodRange({ kind: 'month', year: 2026, index: 2 })).toEqual({ from: '2026-02-01', to: '2026-02-28' })
  expect(periodRange({ kind: 'quarter', year: 2026, index: 4 })).toEqual({ from: '2026-10-01', to: '2026-12-31' })
  expect(periodRange({ kind: 'year', year: 2028, index: 1 })).toEqual({ from: '2028-01-01', to: '2028-12-31' })
})

test('previousPeriod cruza año', () => {
  expect(previousPeriod({ kind: 'month', year: 2026, index: 1 })).toEqual({ kind: 'month', year: 2025, index: 12 })
  expect(previousPeriod({ kind: 'quarter', year: 2026, index: 1 })).toEqual({ kind: 'quarter', year: 2025, index: 4 })
  expect(previousPeriod({ kind: 'year', year: 2026, index: 1 })).toEqual({ kind: 'year', year: 2025, index: 1 })
})

test('periodOf', () => {
  expect(periodOf('2026-11-30', 'month')).toEqual({ kind: 'month', year: 2026, index: 11 })
  expect(periodOf('2026-11-30', 'quarter')).toEqual({ kind: 'quarter', year: 2026, index: 4 })
})

test('nextDueDate mensual respeta el día ancla', () => {
  expect(nextDueDate('2026-01-31', 'monthly', 31)).toBe('2026-02-28')
  expect(nextDueDate('2026-02-28', 'monthly', 31)).toBe('2026-03-31')
  expect(nextDueDate('2028-01-31', 'monthly', 31)).toBe('2028-02-29')
  expect(nextDueDate('2026-03-10', 'weekly', 10)).toBe('2026-03-17')
  expect(nextDueDate('2028-02-29', 'yearly', 29)).toBe('2029-02-28')
  expect(nextDueDate('2026-03-10', 'none', 10)).toBeNull()
})

test('lastNMonths', () =>
  expect(lastNMonths({ kind: 'month', year: 2026, index: 2 }, 3).map(p => p.index)).toEqual([12, 1, 2]))

test('addDays y daysBetween', () => {
  expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
  expect(daysBetween('2026-01-28', '2026-01-31')).toBe(3)
})
