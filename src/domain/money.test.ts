import { parseAmountToCents, formatPEN, sumCents } from './money'

test.each([
  ['50', 5000], ['S/ 50', 5000], ['s/50', 5000], ['12.50', 1250], ['12,50', 1250],
  ['12,5', 1250], ['1,250', 125000], ['1.250', 125000], ['1,250.75', 125075], ['0', null], ['abc', null],
] as const)('parseAmountToCents(%s) = %s', (s, c) => expect(parseAmountToCents(s)).toBe(c))

test('formatPEN', () => {
  expect(formatPEN(123450)).toBe('S/ 1,234.50')
  expect(formatPEN(-5000)).toBe('-S/ 50.00')
})

test('sumCents es exacto', () => expect(sumCents([10, 20, 30])).toBe(60))
