// Lógica pura de la función parse-entry (sin APIs de Deno, para probarla con Vitest).

export type AiResult = {
  kind: 'income' | 'expense'
  amountCents: number | null
  category: string
  description: string
  date: string
}

export const SYSTEM_PROMPT = `Eres el asistente de una app de finanzas familiares en Perú (moneda: soles, S/).
Recibes una frase corta escrita o dictada por el usuario sobre un gasto o un ingreso.
Devuelve: kind ("expense" si gastó o pagó, "income" si recibió o cobró), amountCents (monto en céntimos de sol, entero; null si la frase no dice monto),
category (exactamente una de las categorías dadas; si ninguna encaja usa la que se llame "Otros" u "Otros ingresos"),
description (2 a 5 palabras, sin el monto ni la fecha) y date (YYYY-MM-DD; interpreta "hoy", "ayer", días de la semana, etc. respecto de la fecha de hoy; nunca una fecha futura).
"lucas" significa soles. Interpreta números escritos en palabras.`

export function buildPrompt(text: string, categories: string[], today: string): string {
  return `Hoy es ${today}.\nCategorías: ${categories.join(', ')}.\nFrase: """${text}"""`
}

const ISO = /^\d{4}-\d{2}-\d{2}$/

/** Valida la respuesta del modelo; null si no sirve. */
export function validateAiResult(x: unknown, categories: string[], today: string): AiResult | null {
  if (!x || typeof x !== 'object') return null
  const r = x as Record<string, unknown>
  if (r.kind !== 'income' && r.kind !== 'expense') return null
  if (typeof r.category !== 'string' || !categories.includes(r.category)) return null
  const amount = r.amountCents
  if (amount !== null && (typeof amount !== 'number' || !Number.isInteger(amount) || amount <= 0)) return null
  const date = typeof r.date === 'string' && ISO.test(r.date) && r.date <= today ? r.date : today
  return {
    kind: r.kind,
    amountCents: amount as number | null,
    category: r.category,
    description: typeof r.description === 'string' ? r.description.slice(0, 80) : '',
    date,
  }
}
