import { isWithin, periodOf, periodRange, type ISODate } from './dates'
import { formatPEN, sumCents } from './money'
import type { Goal, GoalDeposit } from './types'
import { t } from '../i18n'

export type GoalStatus = {
  goal: Goal
  savedCents: number
  /** Lo que falta para llegar; 0 si ya se llegó. */
  leftCents: number
  /** Entero hacia abajo: 100 solo aparece cuando de verdad se llegó. */
  pct: number
  state: 'active' | 'done' | 'late'
  /** Cuánto separar al mes para llegar a tiempo; null si no hay fecha, ya se llegó o la fecha pasó. */
  monthlyCents: number | null
  /** Lo que falta separar este mes para cumplir con la cuota. */
  dueNowCents: number
  /** Meses para aportar, contando este. */
  months: number
}

const depositsOf = (g: Goal, deposits: readonly GoalDeposit[]) => deposits.filter(d => d.goalId === g.id && d.deletedAt === null)
const monthIndex = (d: ISODate) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7))

/** Aportes menos lo que se sacó en el mes de `today`. */
function savedThisMonth(g: Goal, deposits: readonly GoalDeposit[], today: ISODate): number {
  const month = periodRange(periodOf(today, 'month'))
  return sumCents(depositsOf(g, deposits).filter(d => isWithin(d.date, month)).map(d => d.amountCents))
}

export function goalStatus(goal: Goal, deposits: readonly GoalDeposit[], today: ISODate): GoalStatus {
  // Nunca negativo: dos equipos pueden haber sacado lo mismo sin conexión.
  const savedCents = Math.max(0, goal.initialCents + sumCents(depositsOf(goal, deposits).map(d => d.amountCents)))
  const leftCents = Math.max(0, goal.targetCents - savedCents)
  const pct = Math.min(100, Math.floor((savedCents * 100) / goal.targetCents))
  const state = leftCents === 0 ? 'done' : goal.dueDate !== null && goal.dueDate < today ? 'late' : 'active'
  const base = { goal, savedCents, leftCents, pct, state, monthlyCents: null, dueNowCents: 0, months: 0 } as const
  if (state !== 'active' || goal.dueDate === null) return base

  // El mes en que se necesita no cuenta, para llegar con el dinero completo; este mes siempre cuenta.
  const months = Math.max(1, monthIndex(goal.dueDate) - monthIndex(today))
  // La cuota sale de lo que había al empezar el mes: así no cambia con cada aporte.
  const month = savedThisMonth(goal, deposits, today)
  const monthlyCents = Math.ceil((goal.targetCents - savedCents + month) / months / 100) * 100
  return { ...base, months, monthlyCents, dueNowCents: Math.min(leftCents, Math.max(0, monthlyCents - month)) }
}

/** Primero las que tienen fecha más cercana, luego las sin fecha; las cumplidas al final. */
export function goalStatuses(goals: readonly Goal[], deposits: readonly GoalDeposit[], today: ISODate): GoalStatus[] {
  const key = (s: GoalStatus) => `${s.state === 'done' ? 1 : 0}${s.goal.dueDate ?? '9999'}${s.goal.createdAt}`
  return goals.filter(g => g.deletedAt === null).map(g => goalStatus(g, deposits, today)).sort((a, b) => key(a).localeCompare(key(b)))
}

export function goalsTotal(rows: readonly GoalStatus[]): number {
  return sumCents(rows.map(r => r.savedCents))
}

/** Lo separado este mes en todas las metas; para quien solo lleva ingresos y gastos, sin saldos. */
export function goalsThisMonth(goals: readonly Goal[], deposits: readonly GoalDeposit[], today: ISODate): number {
  return Math.max(0, sumCents(goals.filter(g => g.deletedAt === null).map(g => savedThisMonth(g, deposits, today))))
}

/** Qué hacer ahora con la meta, en una frase. */
export function goalAdvice(s: GoalStatus): string {
  if (s.state === 'done') return t('¡Meta cumplida!')
  if (s.state === 'late') return t('La fecha ya pasó. Te faltan {a}.', { a: formatPEN(s.leftCents) })
  if (s.monthlyCents === null) return t('Te faltan {a}. Separa cuando puedas.', { a: formatPEN(s.leftCents) })
  if (s.dueNowCents === 0) return t('Ya separaste lo de este mes.')
  if (s.months === 1) return t('Separa {a} este mes para llegar.', { a: formatPEN(s.dueNowCents) })
  if (s.dueNowCents < s.monthlyCents) return t('Este mes te falta separar {a}.', { a: formatPEN(s.dueNowCents) })
  return t('Separa {a} al mes para llegar.', { a: formatPEN(s.monthlyCents) })
}
