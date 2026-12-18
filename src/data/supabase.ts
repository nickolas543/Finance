import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { PushRow } from '../push/subscribe'
import type { RemoteStore } from './sync'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** Si no hay variables de Supabase, la app funciona solo en este equipo. */
export const cloudConfigured = Boolean(url && anonKey)

let client: SupabaseClient | null = null
export function getSupabase(): SupabaseClient | null {
  if (!cloudConfigured) return null
  client ??= createClient(url!, anonKey!, { auth: { persistSession: true, autoRefreshToken: true } })
  return client
}

const PAGE = 1000

export function supabaseStore(sb: SupabaseClient): RemoteStore {
  return {
    async upsert(table, rows) {
      for (let i = 0; i < rows.length; i += PAGE) {
        const { error } = await sb.from(table).upsert(rows.slice(i, i + PAGE), { onConflict: 'id' })
        if (error) throw new Error(error.message)
      }
    },
    async pullSince(table, householdId, since) {
      const out: Record<string, unknown>[] = []
      let cursor = since
      for (;;) {
        let q = sb.from(table).select('*').eq('household_id', householdId).order('synced_at').limit(PAGE)
        if (cursor) q = q.gt('synced_at', cursor)
        const { data, error } = await q
        if (error) throw new Error(error.message)
        out.push(...data)
        if (data.length < PAGE) return out
        cursor = data[data.length - 1].synced_at as string
      }
    },
  }
}

/** Lo mínimo que la app necesita de la nube (fácil de simular en pruebas). */
export interface CloudClient {
  sessionEmail(): Promise<string | null>
  /** Errores: Error(message = código de Supabase Auth, p. ej. invalid_credentials). */
  signIn(email: string, password: string): Promise<void>
  signUp(email: string, password: string): Promise<void>
  joinHousehold(localId: string): Promise<string>
  signOut(): Promise<void>
  savePushSubscription(row: PushRow): Promise<void>
}

function authCheck(error: { code?: string; message: string } | null) {
  if (error) throw new Error(error.code ?? error.message)
}

export function supabaseCloud(sb: SupabaseClient): CloudClient {
  const check = (error: { message: string } | null) => {
    if (error) throw new Error(error.message)
  }
  return {
    async sessionEmail() {
      const { data } = await sb.auth.getSession()
      return data.session?.user.email ?? null
    },
    async signIn(email, password) {
      authCheck((await sb.auth.signInWithPassword({ email, password })).error)
    },
    async signUp(email, password) {
      const { data, error } = await sb.auth.signUp({ email, password })
      authCheck(error)
      // Sin sesión significa que el proyecto aún pide confirmar el correo.
      if (!data.session) throw new Error('email_not_confirmed')
    },
    async joinHousehold(localId) {
      const { data, error } = await sb.rpc('join_or_create_household', { local_id: localId })
      check(error)
      return data as string
    },
    async signOut() {
      check((await sb.auth.signOut()).error)
    },
    async savePushSubscription(row) {
      const { data } = await sb.auth.getUser()
      if (!data.user) throw new Error('Sin sesión')
      check((await sb.from('push_subscriptions').upsert({ ...row, user_id: data.user.id })).error)
    },
  }
}

/** Llama a la función parse-entry con la sesión del usuario. */
export function supabaseInvokeParse(sb: SupabaseClient) {
  return async (body: { text: string; today: string; categories: string[] }) => {
    const { data, error } = await sb.functions.invoke('parse-entry', { body })
    if (error) throw error
    return data
  }
}
