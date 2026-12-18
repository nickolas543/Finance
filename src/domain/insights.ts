import { formatPEN } from './money'
import type { CategoryRow, Summary } from './stats'

const fmtPct = (n: number) => `${String(n).replace('.', ',')} %`

/** Hasta 3 frases: mayor cambio vs periodo anterior, categoría principal y saldo. */
export function summarySentences(rows: readonly CategoryRow[], cur: Summary, periodLabel: string, prevLabel: string): string[] {
  if (rows.length === 0 && cur.incomeCents === 0 && cur.expenseCents === 0) return [`Aún no hay movimientos en ${periodLabel}.`]

  const out: string[] = []
  const change = rows
    .filter(r => r.categoryId !== 'other' && r.changePct !== null && Math.abs(r.changePct) >= 10)
    .sort((a, b) => Math.abs(b.changePct!) - Math.abs(a.changePct!))[0]
  if (change) {
    const c = change.changePct!
    out.push(`Gastaste ${Math.abs(c)} % ${c > 0 ? 'más' : 'menos'} en ${change.name} que en ${prevLabel}.`)
  }
  if (rows[0]) out.push(`Tu mayor gasto fue ${rows[0].name}: ${fmtPct(rows[0].pct)} del total.`)
  out.push(
    cur.balanceCents >= 0
      ? `En ${periodLabel} te quedan ${formatPEN(cur.balanceCents)} después de gastos.`
      : `En ${periodLabel} gastaste ${formatPEN(-cur.balanceCents)} más de lo que ingresó.`,
  )
  return out
}
