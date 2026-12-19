import { createClient } from '@supabase/supabase-js'
import type { StoredPin } from '../security/pin'
import { FinanzasDB } from './db'
import { pinPending, pushPin, savePin, syncPin } from './pin'
import { supabaseCloud } from './supabase'

const A: StoredPin = { hash: 'a', salt: 's' }
const B: StoredPin = { hash: 'b', salt: 's' }
const newDb = () => new FinanzasDB(`pin-${Math.random()}`)
const local = async (db: FinanzasDB) => (await db.meta.get('pin'))?.value

function account(pin: StoredPin | null) {
  const c = {
    stored: pin,
    online: true,
    pin: async () => { if (!c.online) throw new Error('sin red'); return c.stored },
    knownPin: async () => c.stored,
    savePin: async (p: StoredPin) => { if (!c.online) throw new Error('sin red'); c.stored = p },
  }
  return c
}

test('un equipo nuevo recibe el PIN de la cuenta, aunque falle la red justo después de entrar', async () => {
  for (const online of [true, false]) {
    const db = newDb()
    await syncPin(db, Object.assign(account(A), { online }))
    expect(await local(db)).toEqual(A)
  }
})

test('si la cuenta aún no tiene PIN, sube el del equipo', async () => {
  const db = newDb()
  const cloud = account(null)
  await db.meta.put({ key: 'pin', value: A })
  await syncPin(db, cloud)
  expect(cloud.stored).toEqual(A)
})

test('el PIN cambiado en otro equipo llega a este', async () => {
  const db = newDb()
  await db.meta.put({ key: 'pin', value: A })
  await syncPin(db, account(B))
  expect(await local(db)).toEqual(B)
})

test('un cambio sin internet no se pierde y se sube después', async () => {
  const db = newDb()
  const cloud = Object.assign(account(A), { online: false })
  await savePin(db, B)
  await expect(syncPin(db, cloud)).rejects.toThrow('sin red')
  expect(await local(db)).toEqual(B)
  expect(await pinPending(db)).toBe(true)
  cloud.online = true
  await pushPin(db, cloud)
  expect(cloud.stored).toEqual(B)
  expect(await pinPending(db)).toBe(false)
})

test('cuenta sin PIN y equipo sin PIN: se creará uno', async () => {
  const db = newDb()
  await syncPin(db, account(null))
  expect(await local(db)).toBeUndefined()
})

test('con el cliente real de Supabase se guarda y se lee de la cuenta', async () => {
  let meta: Record<string, unknown> = {}
  const user = () => ({ id: 'u1', aud: 'authenticated', email: 'a@example.com', user_metadata: meta, app_metadata: {}, created_at: '2026-01-01' })
  const jwt = [{ alg: 'HS256' }, { sub: 'u1', exp: 4102444800 }, 'x'].map(p => btoa(JSON.stringify(p)).replace(/=+$/, '')).join('.')
  const fetcher = async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = new URL(String(input)).pathname
    if (path.endsWith('/token')) return Response.json({ access_token: jwt, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, user: user() })
    if (init?.method === 'PUT') meta = { ...meta, ...JSON.parse(String(init.body)).data }
    return Response.json(user())
  }
  const cloud = supabaseCloud(createClient('https://x.example.com', 'k', { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: fetcher } }))
  await cloud.signIn('a@example.com', 'clave-segura')
  expect(await cloud.pin()).toBeNull()
  await cloud.savePin(A)
  expect(await cloud.pin()).toEqual(A)
  expect(await cloud.knownPin()).toEqual(A)
})
