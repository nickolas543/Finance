import { seedCategories, seedAccount } from './seed'

const cats = seedCategories('h1', '2026-12-17T00:00:00Z')

test('categorías de gasto del diseño', () =>
  expect(cats.filter(c => c.kind === 'expense').map(c => c.name)).toEqual(
    ['Universidad', 'Pensiones', 'Celulares', 'Casa y servicios', 'Comida', 'Transporte', 'Salud', 'Deudas', 'Otros']))

test('ingresos', () =>
  expect(cats.filter(c => c.kind === 'income').map(c => c.name)).toEqual(['Sueldo', 'Negocio', 'Otros ingresos']))

test('Deudas es categoría de sistema', () => expect(cats.find(c => c.name === 'Deudas')!.system).toBe('debts'))

test('palabras clave sin tildes y en minúscula', () =>
  cats.flatMap(c => c.keywords).forEach(k =>
    expect(k).toBe(k.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase())))

test('Comida reconoce almuerzo, menu y mercado', () =>
  expect(cats.find(c => c.name === 'Comida')!.keywords).toEqual(expect.arrayContaining(['almuerzo', 'menu', 'mercado'])))

test('ids únicos y householdId', () => {
  expect(new Set(cats.map(c => c.id)).size).toBe(cats.length)
  expect(cats.every(c => c.householdId === 'h1' && c.deletedAt === null)).toBe(true)
})

test('cuenta principal', () => expect(seedAccount('h1', 'x')).toMatchObject({ name: 'Principal', type: 'cash', initialCents: 0 }))
