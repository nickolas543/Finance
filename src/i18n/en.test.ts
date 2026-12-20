import { afterEach, expect, test } from 'vitest'
import en from './en'
import { getLang, pct, setLang, t } from './index'
import { keysIn, varsOf } from './keys'
import { seedCategories } from '../domain/seed'
import { ACCOUNT_TYPES, SEED_NAME } from '../domain/accounts'
import { monthName, periodLabel } from '../domain/dates'

// Todo el código de la app como texto (sin pruebas ni esta carpeta).
const sources = import.meta.glob<string>(['/src/**/*.{ts,tsx}', '!/src/**/*.test.{ts,tsx}', '!/src/i18n/**', '!/src/test/**'], { query: '?raw', import: 'default', eager: true })

const used = new Map<string, string>()
for (const [f, code] of Object.entries(sources)) for (const k of keysIn(code)) if (!used.has(k)) used.set(k, f)

afterEach(() => setLang('es'))

test('cada texto de la app tiene su versión en inglés', () => {
  const missing = [...used].filter(([k]) => !(k in en)).map(([k, f]) => `${f}: ${k}`)
  expect(missing).toEqual([])
  expect(used.size).toBeGreaterThan(500)
})

test('las traducciones usan las mismas {variables} que el español', () => {
  const wrong = Object.entries(en).filter(([es, tr]) => varsOf(es) !== varsOf(tr)).map(([es]) => es)
  expect(wrong).toEqual([])
})

test('las categorías y cuentas que trae la app tienen nombre en inglés', () => {
  const names = [...seedCategories('h', '2026-01-01T00:00:00Z').map(c => c.name), SEED_NAME, ...ACCOUNT_TYPES.map(([, l]) => l), 'Efectivo', 'Banco', 'Yape', 'Tarjeta de crédito']
  expect(names.filter(n => !(n in en))).toEqual([])
})

test('cambiar de idioma traduce textos, meses y periodos, y vuelve al español', async () => {
  expect(getLang()).toBe('es')
  expect(t('Ajustes')).toBe('Ajustes')
  await setLang('en')
  expect(document.documentElement.lang).toBe('en')
  expect(t('Ajustes')).toBe('Settings')
  expect(t('Pasaste {a} de {b} a {c}.', { a: 'S/ 10.00', b: 'Cash', c: 'Bank' })).toBe('You moved S/ 10.00 from Cash to Bank.')
  expect(monthName(12)).toBe('December')
  expect(pct(32.2)).toBe('32.2%')
  expect(periodLabel({ kind: 'quarter', year: 2026, index: 4 })).toBe('quarter 4 of 2026')
  await setLang('es')
  expect(t('Ajustes')).toBe('Ajustes')
  expect(monthName(12)).toBe('diciembre')
  expect(pct(32.2)).toBe('32,2 %')
})

test('un texto sin traducción se queda en español, nunca en blanco', async () => {
  await setLang('en')
  expect(t('Texto que no existe {x}', { x: 1 })).toBe('Texto que no existe 1')
})
