// Idioma de la app. El español es el texto original y no carga nada: el inglés se baja en un archivo
// aparte solo si alguien lo elige, así la app en español no pesa ni un byte más.
export type Lang = 'es' | 'en'
type Dict = Record<string, string>

const KEY = 'lang'
let lang: Lang = 'es'
let dict: Dict | null = null
const listeners = new Set<() => void>()

/** Marca un texto fijo de una lista para traducirlo donde se muestra con t(). No cambia nada. */
export const tk = (es: string) => es

export const getLang = (): Lang => lang
/** Porcentaje con la coma o el punto decimal del idioma: "32,2 %" o "32.2%". */
export const pct = (n: number) => (lang === 'en' ? `${n}%` : `${String(n).replace('.', ',')} %`)
/** Para fechas y números: "es-PE" o "en-US". */
export const locale = () => (lang === 'en' ? 'en-US' : 'es-PE')

/**
 * Traduce un texto escrito en español. `{nombre}` se reemplaza con `vars.nombre`.
 * Si falta la traducción, queda el español: nunca se ve una clave ni un hueco.
 */
export function t(es: string, vars?: Record<string, string | number>): string {
  const s = dict?.[es] ?? es
  return vars ? s.replace(/\{([^{}\s]+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s
}

async function load(next: Lang) {
  dict = next === 'en' ? (await import('./en')).default : null
  lang = next
  document.documentElement.lang = next
}

/** Al abrir: el idioma que la persona eligió; si no eligió, español. */
export function initLang(): Promise<void> {
  const saved = localStorage.getItem(KEY)
  return saved === 'en' ? load('en') : Promise.resolve()
}

export async function setLang(next: Lang) {
  localStorage.setItem(KEY, next)
  await load(next)
  for (const f of listeners) f()
}

export function onLangChange(f: () => void): () => void {
  listeners.add(f)
  return () => listeners.delete(f)
}
