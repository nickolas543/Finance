import { formatPEN } from './money'
import type { CategoryRow, Summary } from './stats'
import { pct, t } from '../i18n'

const fmtPct = pct

/** Hasta 3 frases: mayor cambio vs periodo anterior, categoría principal y saldo. */
export function summarySentences(rows: readonly CategoryRow[], cur: Summary, periodLabel: string, prevLabel: string): string[] {
  if (rows.length === 0 && cur.incomeCents === 0 && cur.expenseCents === 0) return [t('Aún no hay movimientos en {a}.', { a: periodLabel })]

  const out: string[] = []
  const change = rows
    .filter(r => r.categoryId !== 'other' && r.changePct !== null && Math.abs(r.changePct) >= 10)
    .sort((a, b) => Math.abs(b.changePct!) - Math.abs(a.changePct!))[0]
  if (change) {
    const c = change.changePct!
    const v = { a: Math.abs(c), c: change.name, d: prevLabel }
    out.push(c > 0 ? t('Gastaste {a} % más en {c} que en {d}.', v) : t('Gastaste {a} % menos en {c} que en {d}.', v))
  }
  if (rows[0]) out.push(t('Tu mayor gasto fue {a}: {b} del total.', { a: rows[0].name, b: fmtPct(rows[0].pct) }))
  out.push(
    cur.balanceCents >= 0
      ? t('En {a} te quedan {b} después de gastos.', { a: periodLabel, b: formatPEN(cur.balanceCents) })
      : t('En {a} gastaste {b} más de lo que ingresó.', { a: periodLabel, b: formatPEN(-cur.balanceCents) }),
  )
  return out
}
