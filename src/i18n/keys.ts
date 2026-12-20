// Solo para pruebas y para revisar traducciones: junta los textos marcados con t(), tr() o tk() en el código.
// Lo usa src/i18n/en.test.ts; la app no lo importa.

const CALL = /\b(?:t|tr|tk)\(\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)')/g

export function keysIn(source: string): string[] {
  const out: string[] = []
  for (const m of source.matchAll(CALL)) {
    const raw = m[1] ?? m[2]
    out.push(m[1] !== undefined ? JSON.parse(`"${raw}"`) : raw.replace(/\\'/g, "'").replace(/\\\\/g, '\\'))
  }
  return out
}

/** Las {variables} de un texto, ordenadas, para comparar español e inglés. */
export const varsOf = (s: string) => [...s.matchAll(/\{([^{}\s]+)\}/g)].map(m => m[1]).sort().join(',')
