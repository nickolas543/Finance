import { createContext, useContext, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { FinanzasDB, TableName } from '../data/db'
import type { Repo } from '../data/repo'
import type { ISODate } from '../domain/dates'

export type AppCtx = { db: FinanzasDB; repo: Repo; today: () => ISODate }

const Ctx = createContext<AppCtx | null>(null)

export function AppProvider({ value, children }: { value: AppCtx; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApp(): AppCtx {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp fuera de AppProvider')
  return v
}

/** Filas vivas (sin papelera) de una tabla; se actualiza sola. undefined mientras carga. */
export function useRows<T>(table: TableName, opts: { includeDeleted?: boolean } = {}): T[] | undefined {
  const { repo } = useApp()
  return useLiveQuery(() => repo.all<T>(table, opts), [table, opts.includeDeleted])
}
