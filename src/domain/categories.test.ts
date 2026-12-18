import { sortCategories } from './categories'
import { mkCat } from '../test/factories'

test('orden alfabético con "Otros" al final', () => {
  const cats = ['Salud', 'Otros', 'Comida', 'Universidad', 'Otros ingresos', 'Celulares'].map(name => mkCat({ name }))
  expect(sortCategories(cats).map(c => c.name)).toEqual(['Celulares', 'Comida', 'Salud', 'Universidad', 'Otros', 'Otros ingresos'])
})
