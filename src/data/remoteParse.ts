import type { ParsedEntry } from '../domain/parser/parseEntry'
import type { Category } from '../domain/types'

type Body = { text: string; today: string; categories: string[] }
type Reply = { result: { kind: 'income' | 'expense'; amountCents: number | null; category: string; description: string; date: string } | null }

const TIMEOUT_MS = 5000

/** Respaldo con IA: solo envía la frase y los nombres de categorías, nunca el historial. */
export function createRemoteParse(invoke: (body: Body) => Promise<Reply>) {
  return async (text: string, cats: Category[], today: string): Promise<ParsedEntry | null> => {
    const live = cats.filter(c => c.deletedAt === null)
    const timeout = new Promise<null>(resolve => setTimeout(() => resolve(null), TIMEOUT_MS))
    try {
      const reply = await Promise.race([invoke({ text, today, categories: live.map(c => c.name) }), timeout])
      const r = reply?.result
      if (!r) return null
      const cat = live.find(c => c.name === r.category)
      return {
        kind: r.kind,
        amountCents: r.amountCents,
        categoryId: cat?.id ?? null,
        description: r.description,
        date: r.date,
        confidence: 0.9,
      }
    } catch {
      return null
    }
  }
}
