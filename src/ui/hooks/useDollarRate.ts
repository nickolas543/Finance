import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { FinanzasDB } from '../../data/db'
import type { ISODate } from '../../domain/dates'
import { parseRate } from '../../domain/dollars'
import { useApp } from '../AppContext'

/** Referencia diaria, gratuita y sin clave. Solo se pide el cambio: no se envía nada de la persona. */
const SOURCE = 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json'
const TIMEOUT_MS = 6000

export type SavedRate = { rate: number; date: ISODate; manual?: boolean }
/** `searching`: todavía no hay ningún cambio, pero viene en camino. */
export type DollarRate = { saved: SavedRate | null; searching: boolean }

async function fetchRate(): Promise<number | null> {
  try {
    const r = await fetch(SOURCE, { cache: 'no-cache', signal: AbortSignal.timeout(TIMEOUT_MS) })
    const pen = ((await r.json()) as { usd?: { pen?: unknown } }).usd?.pen
    return typeof pen === 'number' ? parseRate(pen.toFixed(3)) : null
  } catch {
    return null
  }
}

/** El último tipo de cambio. Cuando se anota en dólares, una vez al día busca el nuevo; sin internet queda el anterior. */
export function useDollarRate(active: boolean): DollarRate {
  const { db, today } = useApp()
  const saved = useLiveQuery(async () => ((await db.meta.get('usdRate'))?.value as SavedRate | undefined) ?? null, [db])
  const day = today()
  const [tried, setTried] = useState<ISODate | null>(null)
  const stale = saved !== undefined && saved?.date !== day
  useEffect(() => {
    if (!active || !stale || !navigator.onLine) return
    let stop = false
    void fetchRate().then(rate => {
      if (stop) return
      if (rate) void db.meta.put({ key: 'usdRate', value: { rate, date: day } satisfies SavedRate })
      else setTried(day)
    })
    return () => {
      stop = true
    }
  }, [active, stale, db, day])
  return { saved: saved ?? null, searching: active && !saved && tried !== day && navigator.onLine }
}

/** El cambio que la persona corrigió vale para el resto del día. */
export const rememberRate = (db: FinanzasDB, rate: number, date: ISODate) => db.meta.put({ key: 'usdRate', value: { rate, date, manual: true } satisfies SavedRate })
