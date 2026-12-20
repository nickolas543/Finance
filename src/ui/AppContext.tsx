import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { FinanzasDB, TableName } from '../data/db'
import type { Repo } from '../data/repo'
import type { ISODate } from '../domain/dates'
import { t } from '../i18n'
import { useLang } from './components/LangPicker'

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
  const rows = useLiveQuery(() => repo.all<T>(table, opts), [table, opts.includeDeleted])
  // Las categorías y cuentas que trae la app ("Comida", "Efectivo") se muestran en el idioma elegido;
  // las que creó la persona quedan como las escribió. En la base siguen igual.
  const lang = useLang()
  return useMemo(
    () => (rows && lang !== 'es' && (table === 'categories' || table === 'accounts') ? rows.map(r => ({ ...r, name: t((r as { name: string }).name) })) : rows),
    [rows, lang, table],
  )
}
