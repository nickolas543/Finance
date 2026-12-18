import { parseEntry } from './parseEntry'
import { wordsToNumber } from './numbers'
import { seedCategories } from '../seed'

const cats = seedCategories('h1', 'x')
const TODAY = '2026-12-17' // jueves

test.each([
  ['gasté 50 soles en comida', 'expense', 5000, 'Comida', '2026-12-17'],
  ['50 soles comida', 'expense', 5000, 'Comida', '2026-12-17'],
  ['pensión 850', 'expense', 85000, 'Pensiones', '2026-12-17'],
  ['ayer 12,50 menú', 'expense', 1250, 'Comida', '2026-12-16'],
  ['anteayer taxi s/15', 'expense', 1500, 'Transporte', '2026-12-15'],
  ['recarga claro 30 lucas', 'expense', 3000, 'Celulares', '2026-12-17'],
  ['pagué la luz cien soles', 'expense', 10000, 'Casa y servicios', '2026-12-17'],
  ['me pagaron el sueldo 3,500', 'income', 350000, 'Sueldo', '2026-12-17'],
  ['cobré 1.250 de una venta', 'income', 125000, 'Negocio', '2026-12-17'],
  ['el lunes farmacia 45.90', 'expense', 4590, 'Salud', '2026-12-14'],
  ['15/12 mercado 230', 'expense', 23000, 'Comida', '2026-12-15'],
  ['matrícula universidad mil doscientos', 'expense', 120000, 'Universidad', '2026-12-17'],
  ['Almuerzo en Plaza Vea S/ 38.50', 'expense', 3850, 'Comida', '2026-12-17'],
])('%s', (text, kind, cents, catName, date) => {
  const r = parseEntry(text, cats, TODAY)
  expect(r).toMatchObject({ kind, amountCents: cents, date })
  expect(cats.find(c => c.id === r.categoryId)?.name).toBe(catName)
  expect(r.confidence).toBe(1)
})

test('sin categoría reconocible baja la confianza', () => {
  expect(parseEntry('80 regalo para mi hermano', cats, TODAY)).toMatchObject({ amountCents: 8000, categoryId: null, confidence: 0.5 })
})

test('sin monto', () => expect(parseEntry('almuerzo', cats, TODAY)).toMatchObject({ amountCents: null, confidence: 0.5 }))
test('nada reconocible', () => expect(parseEntry('hola', cats, TODAY).confidence).toBe(0))

test('descripción limpia', () => {
  expect(parseEntry('ayer 12,50 menú', cats, TODAY).description).toBe('menú')
  expect(parseEntry('gasté 50 soles en comida', cats, TODAY).description).toBe('comida')
  expect(parseEntry('80 regalo para mi hermano', cats, TODAY).description).toBe('regalo para hermano')
})

test('palabra aprendida', () => {
  const c2 = cats.map(c => (c.name === 'Comida' ? { ...c, keywords: [...c.keywords, 'cevicheria'] } : c))
  expect(c2.find(c => c.id === parseEntry('cevichería 40', c2, TODAY).categoryId)!.name).toBe('Comida')
})

test('categoría borrada no se usa', () => {
  const c2 = cats.map(c => (c.name === 'Comida' ? { ...c, deletedAt: 'x' } : c))
  expect(parseEntry('almuerzo 20', c2, TODAY).categoryId).toBeNull()
})

test('fecha dd/mm futura es del año pasado', () => expect(parseEntry('20/12 pan 5', cats, TODAY).date).toBe('2025-12-20'))

test.each([
  ['cincuenta', 50], ['cien', 100], ['ciento veinte', 120], ['treinta y cinco', 35], ['mil doscientos', 1200],
  ['dos mil', 2000], ['quinientos', 500], ['veintiuno', 21], ['hola', null],
] as const)('wordsToNumber(%s) = %s', (w, n) => expect(wordsToNumber(w)?.value ?? null).toBe(n))
