/** Minúsculas y sin tildes; conserva ñ como n. */
export function normalize(s: string): string {
  return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

/** Quita signos de puntuación al borde de una palabra. */
export function trimPunct(s: string): string {
  return s.replace(/^[^\p{L}\p{N}/]+|[^\p{L}\p{N}]+$/gu, '')
}

export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** ¿Aparece la frase como palabra(s) completas dentro del texto normalizado? */
export function containsPhrase(normText: string, phrase: string): boolean {
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegExp(phrase)}($|[^\\p{L}\\p{N}])`, 'u').test(normText)
}
