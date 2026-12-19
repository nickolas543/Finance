import { daysBetween, todayLima, type ISODate } from './dates'

/** Hasta cuándo se puede escribir, según el servidor. */
export type Access = { trialEndsAt: string; paidUntil: string | null }

export type Plan = { kind: 'free' | 'trial' | 'paid' | 'expired'; until: ISODate; daysLeft: number }

/** A partir de 2090 se considera una cuenta de cortesía, sin vencimiento. */
const FOREVER = '2090'

export function planOf(a: Access, now = new Date()): Plan {
  const paid = a.paidUntil !== null && Date.parse(a.paidUntil) >= Date.parse(a.trialEndsAt)
  const end = new Date(paid ? a.paidUntil! : a.trialEndsAt)
  const until = todayLima(end)
  const daysLeft = Math.max(0, daysBetween(todayLima(now), until))
  if (end <= now) return { kind: 'expired', until, daysLeft: 0 }
  return { kind: !paid ? 'trial' : until > FOREVER ? 'free' : 'paid', until, daysLeft }
}
