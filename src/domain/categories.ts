import type { Category } from './types'

const isOther = (c: Category) => c.name.toLowerCase().startsWith('otros')

/** Alfabético en español, con las categorías "Otros…" al final. */
export function sortCategories(cats: readonly Category[]): Category[] {
  return [...cats].sort((a, b) => Number(isOther(a)) - Number(isOther(b)) || a.name.localeCompare(b.name, 'es'))
}
