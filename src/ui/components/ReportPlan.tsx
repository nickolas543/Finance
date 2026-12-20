import type { ReactNode } from 'react'
import { balanceTotals, type Balance } from '../../domain/accounts'
import type { BudgetRow } from '../../domain/budget'
import { monthName, type ISODate, type Period } from '../../domain/dates'
import type { GoalStatus } from '../../domain/goals'
import { formatPEN, sumCents } from '../../domain/money'
import { pct as percent, t } from '../../i18n'

/** Topes para que la sección no crezca: lo que no entra se resume en una línea. */
export const PLAN_LIMITS = { accounts: 4, budgets: 4, goals: 3 }

const plain = (cents: number) => Math.round(cents / 100).toLocaleString('en-US')
const shortDate = (d: ISODate) => d.split('-').reverse().join('/')

function Meter({ name, value, pct, tone, note }: { name: string; value: string; pct: number; tone?: 'over' | 'done'; note?: string }) {
  return (
    <div className={`rp-meter${tone ? ` rp-meter--${tone}` : ''}`}>
      <p><span>{name}</span><b>{value}</b><em>{percent(pct)}</em></p>
      <i><b style={{ width: `${Math.min(100, pct)}%` }} /></i>
      {note && <small>{note}</small>}
    </div>
  )
}

const More = ({ n, one, many }: { n: number; one: string; many: string }) => (n > 0 ? <p className="rp-more">{t('y {n} {cosa} más', { n, cosa: n === 1 ? one : many })}</p> : null)

function Accounts({ rows, freeCents }: { rows: readonly Balance[]; freeCents: number | null }) {
  // Si sobra solo una cuenta se muestra igual: resumirla ocuparía la misma línea.
  const cut = rows.length > PLAN_LIMITS.accounts + 1 ? PLAN_LIMITS.accounts : rows.length
  const rest = rows.slice(cut)
  const { haveCents, oweCents } = balanceTotals(rows)
  const line = (key: string, name: ReactNode, cents: number) => (
    <tr key={key}><td>{name}</td><td className={cents < 0 ? 'neg' : undefined}>{formatPEN(cents)}</td></tr>
  )
  return (
    <table className="rp-table rp-table--plain rp-money" aria-label={t('Saldo de las cuentas')}>
      <tbody>
        {rows.slice(0, cut).map(r => line(r.account.id, r.account.name, r.cents))}
        {rest.length > 0 && line('rest', t('Otras {a} cuentas', { a: rest.length }), sumCents(rest.map(r => r.cents)))}
        <tr className="rp-total"><td>{oweCents > 0 ? t('Total sin tarjetas de crédito') : t('Total')}</td><td>{formatPEN(haveCents)}</td></tr>
        {freeCents !== null && (
          <tr className="rp-result"><td>{freeCents < 0 ? t('Falta para pagos y metas') : t('Puedes gastar este mes')}</td><td className={freeCents < 0 ? 'neg' : undefined}>{formatPEN(Math.abs(freeCents))}</td></tr>
        )}
      </tbody>
    </table>
  )
}

function goalNote(s: GoalStatus): string {
  if (s.state === 'done') return t('Meta cumplida')
  if (s.goal.dueDate === null) return t('Falta {a} · sin fecha', { a: plain(s.leftCents) })
  if (s.state === 'late') return t('Falta {a} · venció el {b}', { a: plain(s.leftCents), b: shortDate(s.goal.dueDate) })
  return t('{a} al mes hasta el {b}', { a: plain(s.monthlyCents ?? 0), b: shortDate(s.goal.dueDate) })
}

type Props = {
  accounts: { rows: readonly Balance[]; configured: boolean }
  /** Lo que se puede gastar hoy; null si no se puede calcular. */
  freeCents: number | null
  budgets: readonly BudgetRow[]
  budgetMonth: Period
  goals: readonly GoalStatus[]
}

/** Cuentas, presupuesto y metas del reporte A4, en tres columnas. */
export function ReportPlan({ accounts, freeCents, budgets, budgetMonth, goals }: Props) {
  return (
    <div className="rp-panel rp-cols">
      <div>
        <h3>{t('Dónde está el dinero')}</h3>
        {accounts.configured ? <Accounts rows={accounts.rows} freeCents={freeCents} /> : <p className="rp-empty">{t('Aún no hay saldos. Se agregan en Cuentas.')}</p>}
      </div>
      <div>
        <h3>{t('Presupuesto de')}{' '}{monthName(budgetMonth.index)} (S/)</h3>
        {budgets.length === 0 && <p className="rp-empty">{t('Sin límites de gasto. Se ponen en Presupuesto.')}</p>}
        {budgets.slice(0, PLAN_LIMITS.budgets).map(b => (
          <Meter key={b.category.id} name={b.category.name} value={`${plain(b.spentCents)} ${t('de')} ${plain(b.budgetCents)}`} pct={b.pct} tone={b.level === 'over' ? 'over' : undefined} />
        ))}
        <More n={budgets.length - PLAN_LIMITS.budgets} one={t('categoría')} many={t('categorías')} />
      </div>
      <div>
        <h3>{t('Metas de ahorro (S/)')}</h3>
        {goals.length === 0 && <p className="rp-empty">{t('Sin metas. Se crean en Metas.')}</p>}
        {goals.slice(0, PLAN_LIMITS.goals).map(g => (
          <Meter key={g.goal.id} name={g.goal.name} value={`${plain(g.savedCents)} ${t('de')} ${plain(g.goal.targetCents)}`} pct={g.pct} tone={g.state === 'done' ? 'done' : undefined} note={goalNote(g)} />
        ))}
        <More n={goals.length - PLAN_LIMITS.goals} one="meta" many="metas" />
      </div>
    </div>
  )
}
