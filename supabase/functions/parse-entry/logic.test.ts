import { buildPrompt, validateAiResult } from './logic'

const cats = ['Comida', 'Transporte', 'Sueldo']
const ok = { kind: 'expense', amountCents: 2500, category: 'Comida', description: 'ceviche', date: '2026-12-17' }

test('acepta resultado válido', () => expect(validateAiResult(ok, cats, '2026-12-17')).toEqual(ok))
test('rechaza categoría inventada', () => expect(validateAiResult({ ...ok, category: 'Viajes' }, cats, '2026-12-17')).toBeNull())
test('rechaza monto no entero o ≤ 0', () => {
  expect(validateAiResult({ ...ok, amountCents: 12.5 }, cats, '2026-12-17')).toBeNull()
  expect(validateAiResult({ ...ok, amountCents: 0 }, cats, '2026-12-17')).toBeNull()
})
test('monto desconocido es null', () => expect(validateAiResult({ ...ok, amountCents: null }, cats, '2026-12-17')?.amountCents).toBeNull())
test('fecha futura o inválida se cambia por hoy', () => {
  expect(validateAiResult({ ...ok, date: '2027-05-01' }, cats, '2026-12-17')?.date).toBe('2026-12-17')
  expect(validateAiResult({ ...ok, date: 'ayer' }, cats, '2026-12-17')?.date).toBe('2026-12-17')
})
test('basura es null', () => expect(validateAiResult('hola', cats, '2026-12-17')).toBeNull())
test('el prompt incluye la frase, las categorías y la fecha', () => {
  const p = buildPrompt('veinticinco del ceviche', cats, '2026-12-17')
  expect(p).toContain('veinticinco del ceviche')
  expect(p).toContain('Comida, Transporte, Sueldo')
  expect(p).toContain('2026-12-17')
})
