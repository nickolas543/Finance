import { createClient, isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js'
import type { Access } from '../domain/access'
import type { PushRow } from '../push/subscribe'
import type { StoredPin } from '../security/pin'
import type { RemoteStore } from './sync'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_KEY as string | undefined

/** Si no hay variables de Supabase, la app funciona solo en este equipo. */
export const cloudConfigured = Boolean(url && key)

let client: SupabaseClient | null = null
export function getSupabase(): SupabaseClient | null {
  if (!cloudConfigured) return null
  client ??= createClient(url!, key!, { auth: { persistSession: true, autoRefreshToken: true } })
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
  /** null: no hay sesión. Error 'offline': hay una guardada, pero sin internet no se puede renovar. */
  sessionEmail(): Promise<string | null>
  /** Errores: Error(message = código de Supabase Auth, p. ej. invalid_credentials). */
  signIn(email: string, password: string): Promise<void>
  /** 'confirm': falta escribir el código enviado al correo. */
  signUp(email: string, password: string): Promise<'ok' | 'confirm'>
  verifyEmail(email: string, code: string): Promise<void>
  resendCode(email: string): Promise<void>
  requestReset(email: string): Promise<void>
  resetPassword(email: string, code: string, password: string): Promise<void>
  access(): Promise<Access>
  /** true solo si el servidor confirma que la cuenta ya no existe (se eliminó desde otro equipo). */
  accountGone(): Promise<boolean>
  /** Error(message = 'invalid_code') si no existe o ya se usó. */
  redeem(code: string): Promise<void>
  /** Comprueba la contraseña y borra la cuenta con todos sus datos. */
  deleteAccount(email: string, password: string): Promise<void>
  joinHousehold(localId: string): Promise<string>
  /** Huella del PIN guardada con la cuenta, consultada al servidor (falla sin internet). */
  pin(): Promise<StoredPin | null>
  /** La misma huella según la sesión guardada en el equipo; puede estar atrasada. */
  knownPin(): Promise<StoredPin | null>
  savePin(pin: StoredPin): Promise<void>
  signOut(): Promise<void>
  savePushSubscription(row: PushRow): Promise<void>
}

function pinOf(user: { user_metadata?: Record<string, unknown> } | null | undefined): StoredPin | null {
  const p = user?.user_metadata?.pin as Partial<StoredPin> | undefined
  return typeof p?.hash === 'string' && typeof p.salt === 'string' ? { hash: p.hash, salt: p.salt } : null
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
      const { data, error } = await sb.auth.getSession()
      // La sesión se renueva cada hora: sin internet no se puede, pero eso no significa que esté cerrada.
      if (!data.session && isAuthRetryableFetchError(error)) throw new Error('offline')
      return data.session?.user.email ?? null
    },
    async signIn(email, password) {
      authCheck((await sb.auth.signInWithPassword({ email, password })).error)
    },
    async signUp(email, password) {
      const { data, error } = await sb.auth.signUp({ email, password })
      authCheck(error)
      if (data.session) return 'ok'
      // Con confirmación activa, Supabase no dice que el correo ya existe: devuelve un usuario sin identidades.
      if (data.user?.identities?.length === 0) throw new Error('user_already_exists')
      return 'confirm'
    },
    async verifyEmail(email, token) {
      authCheck((await sb.auth.verifyOtp({ email, token, type: 'email' })).error)
    },
    async resendCode(email) {
      authCheck((await sb.auth.resend({ type: 'signup', email })).error)
    },
    async requestReset(email) {
      authCheck((await sb.auth.resetPasswordForEmail(email)).error)
    },
    async resetPassword(email, token, password) {
      // Si la contraseña se rechazó, el código ya se usó pero la sesión sigue: se puede reintentar.
      const { data } = await sb.auth.getSession()
      if (data.session?.user.email !== email) authCheck((await sb.auth.verifyOtp({ email, token, type: 'recovery' })).error)
      authCheck((await sb.auth.updateUser({ password })).error)
      await sb.auth.signOut({ scope: 'others' })
    },
    async access() {
      const { data, error } = await sb.from('households').select('trial_ends_at, paid_until').limit(1).single()
      check(error)
      return { trialEndsAt: data!.trial_ends_at as string, paidUntil: data!.paid_until as string | null }
    },
    async accountGone() {
      return (await sb.auth.getUser()).error?.code === 'user_not_found'
    },
    async redeem(code) {
      check((await sb.rpc('redeem_code', { code })).error)
    },
    async deleteAccount(email, password) {
      authCheck((await sb.auth.signInWithPassword({ email, password })).error)
      check((await sb.rpc('delete_my_account')).error)
      await sb.auth.signOut({ scope: 'local' })
    },
    async joinHousehold(localId) {
      const { data, error } = await sb.rpc('join_or_create_household', { local_id: localId })
      check(error)
      return data as string
    },
    async pin() {
      const { data, error } = await sb.auth.getUser()
      authCheck(error)
      return pinOf(data.user)
    },
    async knownPin() {
      return pinOf((await sb.auth.getSession()).data.session?.user)
    },
    async savePin(pin) {
      authCheck((await sb.auth.updateUser({ data: { pin } })).error)
    },
    async signOut() {
      // Solo este equipo: los demás siguen con su sesión.
      check((await sb.auth.signOut({ scope: 'local' })).error)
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
