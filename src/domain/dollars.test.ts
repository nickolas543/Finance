import { findDollars, formatUSD, parseRate, rateOf, toSoles } from './dollars'

test.each([
  ['20 dólares taxi', true, '20 taxi'],
  ['gasté 20 dolares en comida', true, 'gasté 20 en comida'],
  ['$20 taxi', true, '20 taxi'],
  ['US$ 15.50 netflix', true, '15.50 netflix'],
  ['us$15 netflix', true, '15 netflix'],
  ['20$ almuerzo', true, '20 almuerzo'],
  ['100 usd sueldo', true, '100 sueldo'],
  ['30usd uber', true, '30 uber'],
  ['veinte dólares taxi', true, 'veinte taxi'],
  ['50 soles comida', false, '50 soles comida'],
  ['s/ 50 comida', false, 's/ 50 comida'],
  ['compré dólares 200 soles', false, 'compré dólares 200 soles'],
  ['menús 20', false, 'menús 20'],
])('%s', (text, usd, clean) => expect(findDollars(text)).toEqual({ usd, text: clean }))

test('tipo de cambio escrito a mano', () => {
  expect(['3.48', '3,48', ' 4 ', '', '0', '348', 'abc'].map(parseRate)).toEqual([3.48, 3.48, 4, null, null, null, null])
})

test('el cambio guardado devuelve exactamente los mismos soles', () => {
  expect(formatUSD(123450)).toBe('US$ 1,234.50')
  for (const rate of [3.479, 3.5, 3.48294]) for (const usdCents of [1, 199, 2055, 500000]) {
    const amountCents = toSoles(usdCents, rate)
    if (amountCents) expect(toSoles(usdCents, Number(rateOf({ amountCents, usdCents })))).toBe(amountCents)
  }
  expect(rateOf({ amountCents: 7000, usdCents: 2000 })).toBe('3.50')
  expect(rateOf({ amountCents: 7000 })).toBe('')
})
