import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CloudGate, useCloud } from './CloudGate'
import { useApp } from './AppContext'
import { SyncNotice } from './components/SyncNotice'
import { Settings } from './screens/Settings'
import { renderWith, setupDb } from '../test/render'
import { hashPin, type StoredPin } from '../security/pin'
import { supabaseCloud, type CloudClient } from '../data/supabase'
import { AuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js'
import type { RemoteStore } from '../data/sync'

const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString()

function fakeCloud(email: string | null = null): CloudClient & { accounts: Map<string, string>; confirm: boolean; trialEndsAt: string; stored: StoredPin | null } {
  let session = email
  const accounts = new Map<string, string>([['papa@example.com', 'clave-segura']])
  const unverified = new Set<string>()
  const c = {
    accounts,
    confirm: false,
    trialEndsAt: inDays(30),
    stored: null as StoredPin | null,
    pin: async () => c.stored,
    knownPin: async () => c.stored,
    savePin: async (p: StoredPin) => { c.stored = p },
    sessionEmail: async () => session,
    signIn: async (e: string, p: string) => {
      if (accounts.get(e) !== p) throw new Error('invalid_credentials')
      session = e
    },
    signUp: async (e: string, p: string) => {
      if (accounts.has(e)) throw new Error('user_already_exists')
      accounts.set(e, p)
      if (c.confirm) {
        unverified.add(e)
        return 'confirm' as const
      }
      session = e
      return 'ok' as const
    },
    verifyEmail: async (e: string, code: string) => {
      if (code !== '123456') throw new Error('otp_expired')
      unverified.delete(e)
      session = e
    },
    resendCode: async () => {},
    requestReset: async () => {},
    resetPassword: async (e: string, code: string, p: string) => {
      if (code !== '123456') throw new Error('otp_expired')
      accounts.set(e, p)
      session = e
    },
    accountGone: async () => session !== null && !accounts.has(session),
    access: async () => ({ trialEndsAt: c.trialEndsAt, paidUntil: null }),
    redeem: async (code: string) => {
      if (code !== 'ABCD-EFGH-JKLM') throw new Error('invalid_code')
      c.trialEndsAt = inDays(30)
    },
    deleteAccount: async (e: string, p: string) => {
      if (accounts.get(e) !== p) throw new Error('invalid_credentials')
      accounts.delete(e)
      session = null
    },
    joinHousehold: async (localId: string) => localId,
    signOut: async () => { session = null },
    savePushSubscription: async () => {},
  }
  return c
}
const emptyStore: RemoteStore = { upsert: async () => {}, pullSince: async () => [] }

test('sin nube configurada muestra la app directo', async () => {
  const ctx = await setupDb()
  renderWith(ctx, <CloudGate cloud={null} store={null}><p>app</p></CloudGate>)
  expect(await screen.findByText('app')).toBeInTheDocument()
})

test('entra con correo y contraseña; avisa si la contraseña es incorrecta', async () => {
  const ctx = await setupDb()
  const cloud = fakeCloud()
  renderWith(ctx, <CloudGate cloud={cloud} store={emptyStore}><p>app</p></CloudGate>)
  await userEvent.type(await screen.findByLabelText('Tu correo'), 'Papa@example.com ')
  await userEvent.type(screen.getByLabelText('Contraseña'), 'equivocada')
  await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
  expect(await screen.findByText('Correo o contraseña incorrectos.')).toBeInTheDocument()
  await userEvent.clear(screen.getByLabelText('Contraseña'))
  await userEvent.type(screen.getByLabelText('Contraseña'), 'clave-segura')
  await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
  expect(await screen.findByText('app')).toBeInTheDocument()
})

test('crea cuenta nueva y exige repetir la contraseña igual', async () => {
  const ctx = await setupDb()
  const cloud = fakeCloud()
  renderWith(ctx, <CloudGate cloud={cloud} store={emptyStore}><p>app</p></CloudGate>)
  await userEvent.click(await screen.findByRole('button', { name: 'Crear una cuenta nueva' }))
  await userEvent.type(screen.getByLabelText('Tu correo'), 'mama@example.com')
  expect(screen.getByText('Mínimo 8 caracteres, con letras o números.')).toBeInTheDocument()
  // Una clave de 4 números: el aviso cuenta lo que falta y el botón explica por qué no sigue.
  await userEvent.type(screen.getByLabelText('Contraseña'), '1234')
  expect(screen.getByLabelText('Contraseña')).toHaveAccessibleDescription('Mínimo 8 caracteres: te faltan 4.')
  await userEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('La contraseña debe tener al menos 8 caracteres. Puedes usar letras y números.')
  expect(cloud.accounts.has('mama@example.com')).toBe(false)
  await userEvent.clear(screen.getByLabelText('Contraseña'))
  await userEvent.type(screen.getByLabelText('Contraseña'), 'nueva-clave-1')
  expect(screen.getByText('✓ Tiene 8 caracteres o más.')).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Repite la contraseña'), 'otra-cosa-22')
  await userEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))
  expect(await screen.findByText('Marca la casilla para aceptar los términos y la política de privacidad.')).toBeInTheDocument()
  await userEvent.click(screen.getByLabelText(/Acepto los términos/))
  await userEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))
  expect(await screen.findByText('Las contraseñas no coinciden.')).toBeInTheDocument()
  await userEvent.clear(screen.getByLabelText('Repite la contraseña'))
  await userEvent.type(screen.getByLabelText('Repite la contraseña'), 'nueva-clave-1')
  await userEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))
  expect(await screen.findByText('app')).toBeInTheDocument()
  expect(cloud.accounts.get('mama@example.com')).toBe('nueva-clave-1')
})

test('si el correo ya tiene cuenta lo dice', async () => {
  const ctx = await setupDb()
  renderWith(ctx, <CloudGate cloud={fakeCloud()} store={emptyStore}><p>app</p></CloudGate>)
  await userEvent.click(await screen.findByRole('button', { name: 'Crear una cuenta nueva' }))
  await userEvent.type(screen.getByLabelText('Tu correo'), 'papa@example.com')
  await userEvent.type(screen.getByLabelText('Contraseña'), 'otra-clave-1')
  await userEvent.type(screen.getByLabelText('Repite la contraseña'), 'otra-clave-1')
  await userEvent.click(screen.getByLabelText(/Acepto los términos/))
  await userEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))
  expect(await screen.findByText(/ya tiene cuenta/)).toBeInTheDocument()
})

test('con sesión adopta el hogar remoto y sincroniza', async () => {
  const ctx = await setupDb()
  const cloud = { ...fakeCloud('papa@example.com'), joinHousehold: async () => 'remote-house' }
  const pulls: string[] = []
  const store: RemoteStore = { upsert: async () => {}, pullSince: async (t, h) => { pulls.push(`${t}:${h}`); return [] } }
  renderWith(ctx, <CloudGate cloud={cloud} store={store}><p>app</p></CloudGate>)
  expect(await screen.findByText('app')).toBeInTheDocument()
  expect((await ctx.db.meta.get('householdId'))!.value).toBe('remote-house')
  expect(pulls).toContain('categories:remote-house')
  // El hogar remoto estaba vacío: se siembran categorías nuevas con ese hogar.
  await waitFor(async () => expect(await ctx.db.categories.count()).toBe(12))
})

test('con confirmación activa pide el código del correo', async () => {
  const ctx = await setupDb()
  const cloud = Object.assign(fakeCloud(), { confirm: true })
  renderWith(ctx, <CloudGate cloud={cloud} store={emptyStore}><p>app</p></CloudGate>)
  await userEvent.click(await screen.findByRole('button', { name: 'Crear una cuenta nueva' }))
  await userEvent.type(screen.getByLabelText('Tu correo'), 'mama@example.com')
  await userEvent.type(screen.getByLabelText('Contraseña'), 'nueva-clave-1')
  await userEvent.type(screen.getByLabelText('Repite la contraseña'), 'nueva-clave-1')
  await userEvent.click(screen.getByLabelText(/Acepto los términos/))
  await userEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))
  await userEvent.type(await screen.findByLabelText('Código de 6 números'), '000000')
  await userEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
  expect(await screen.findByText(/El código no es correcto/)).toBeInTheDocument()
  await userEvent.clear(screen.getByLabelText('Código de 6 números'))
  await userEvent.type(screen.getByLabelText('Código de 6 números'), '123456')
  await userEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
  expect(await screen.findByText('app')).toBeInTheDocument()
})

test('recupera la contraseña con un código', async () => {
  const ctx = await setupDb()
  const cloud = fakeCloud()
  renderWith(ctx, <CloudGate cloud={cloud} store={emptyStore}><p>app</p></CloudGate>)
  await userEvent.click(await screen.findByRole('button', { name: 'Olvidé mi contraseña' }))
  await userEvent.type(screen.getByLabelText('Tu correo'), 'papa@example.com')
  await userEvent.click(screen.getByRole('button', { name: 'Enviar código' }))
  await userEvent.type(await screen.findByLabelText('Código de 6 números'), '123456')
  await userEvent.type(screen.getByLabelText('Contraseña nueva'), 'clave-nueva-9')
  await userEvent.type(screen.getByLabelText('Repite la contraseña'), 'clave-nueva-9')
  await userEvent.click(screen.getByRole('button', { name: 'Guardar y entrar' }))
  expect(await screen.findByText('app')).toBeInTheDocument()
  expect(cloud.accounts.get('papa@example.com')).toBe('clave-nueva-9')
})

function AddBill() {
  const { repo } = useApp()
  return <button type="button" onClick={() => void repo.put('bills', { concept: 'Luz' } as never)}>agregar</button>
}

test('plan vencido: no guarda, ofrece activar y el código lo reactiva', async () => {
  vi.stubEnv('VITE_WHATSAPP', '51900000001')
  const ctx = await setupDb()
  const cloud = Object.assign(fakeCloud('papa@example.com'), { trialEndsAt: inDays(-1) })
  renderWith(ctx, <CloudGate cloud={cloud} store={emptyStore}><AddBill /></CloudGate>)
  await userEvent.click(await screen.findByRole('button', { name: 'agregar' }))
  expect(await screen.findByRole('dialog', { name: 'Activa tu plan' })).toBeInTheDocument()
  expect(await ctx.db.bills.count()).toBe(0)
  const wa = screen.getByRole('link', { name: /Por WhatsApp/ })
  expect(wa).toHaveAttribute('href', `https://wa.me/51900000001?text=${encodeURIComponent('Hola, quiero activar Finance.')}`)
  expect(screen.getByText(/WhatsApp 900 000 001/)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Por correo' })).toHaveAttribute('href', 'mailto:financee0611@gmail.com')
  await userEvent.type(screen.getByLabelText('Código de activación'), 'abcd-efgh-jklm')
  await userEvent.click(screen.getByRole('button', { name: 'Activar' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitFor(async () => {
    await userEvent.click(screen.getByRole('button', { name: 'agregar' }))
    expect(await ctx.db.bills.count()).toBeGreaterThan(0)
  })
  vi.unstubAllEnvs()
})

test('cerrar sesión sin internet avisa y no borra lo pendiente; eliminar cuenta vacía el equipo', async () => {
  const ctx = await setupDb()
  const cloud = fakeCloud('papa@example.com')
  let fail = false
  const store: RemoteStore = { upsert: async () => { if (fail) throw new Error('sin red') }, pullSince: async () => [] }
  renderWith(ctx, <CloudGate cloud={cloud} store={store}><Settings /></CloudGate>)
  const out = await screen.findByRole('button', { name: 'Cerrar sesión' })
  fail = true
  await ctx.repo.put('bills', { concept: 'Luz', remindDays: [], status: 'paid' } as never)
  await userEvent.click(out)
  expect(await screen.findByText(/aún no se respaldan/)).toBeInTheDocument()
  expect(await ctx.db.bills.count()).toBe(1)
  await userEvent.click(screen.getByRole('button', { name: 'Eliminar mi cuenta' }))
  await userEvent.type(screen.getByLabelText(/Escribe tu contraseña/), 'mala')
  await userEvent.click(screen.getByRole('button', { name: 'Eliminar para siempre' }))
  expect(await screen.findByText('La contraseña no es correcta.')).toBeInTheDocument()
  await userEvent.clear(screen.getByLabelText(/Escribe tu contraseña/))
  await userEvent.type(screen.getByLabelText(/Escribe tu contraseña/), 'clave-segura')
  await userEvent.click(screen.getByRole('button', { name: 'Eliminar para siempre' }))
  expect(await screen.findByLabelText('Tu correo')).toBeInTheDocument()
  expect(await ctx.db.bills.count()).toBe(0)
})

test('si la cuenta se eliminó desde otro equipo, este también se vacía', async () => {
  const ctx = await setupDb()
  const cloud = fakeCloud('papa@example.com')
  renderWith(ctx, <CloudGate cloud={cloud} store={emptyStore}><p>app</p></CloudGate>)
  expect(await screen.findByText('app')).toBeInTheDocument()
  await ctx.repo.put('bills', { concept: 'Luz' } as never)
  cloud.accounts.delete('papa@example.com')
  cloud.access = async () => { throw new Error('PGRST116') }
  window.dispatchEvent(new Event('online'))
  expect(await screen.findByLabelText('Tu correo')).toBeInTheDocument()
  expect(await ctx.db.bills.count()).toBe(0)
})

test('al volver a entrar, el PIN de la cuenta ya está en el equipo', async () => {
  const ctx = await setupDb()
  const cloud = fakeCloud('papa@example.com')
  const pin = await hashPin('4821')
  await ctx.db.meta.put({ key: 'pin', value: pin }) // creado con una versión anterior, sin subir
  renderWith(ctx, <CloudGate cloud={cloud} store={emptyStore}><Settings /></CloudGate>)
  await userEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }))
  await userEvent.type(await screen.findByLabelText('Tu correo'), 'papa@example.com')
  expect(cloud.stored).toEqual(pin)
  expect(await ctx.db.meta.get('pin')).toBeUndefined()
  await userEvent.type(screen.getByLabelText('Contraseña'), 'clave-segura')
  await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
  await screen.findByRole('button', { name: 'Cerrar sesión' })
  expect((await ctx.db.meta.get('pin'))!.value).toEqual(pin)
})

test('sin internet, un equipo que ya entró abre directo, sin esperar ni pedir la sesión', async () => {
  const ctx = await setupDb()
  const cloud = fakeCloud('papa@example.com')
  await ctx.db.meta.put({ key: 'pin', value: await hashPin('4821') })
  const gate = () => renderWith(ctx, <CloudGate cloud={cloud} store={emptyStore}><SyncState /></CloudGate>)
  const first = gate()
  await screen.findByText('ok')
  first.unmount()
  const never = () => new Promise<never>(() => {}) // así se comporta la red caída: tarda y no responde
  Object.assign(cloud, { sessionEmail: never, pin: never, joinHousehold: never, access: never })
  const second = gate()
  expect(await screen.findByText('syncing')).toBeInTheDocument()
  second.unmount()
  const offline = async () => { throw new Error('offline') }
  Object.assign(cloud, { sessionEmail: offline, pin: offline })
  gate()
  expect(await screen.findByText('error')).toBeInTheDocument()
  expect(screen.queryByLabelText('Tu correo')).toBeNull()
})

test('si la sesión se cerró desde otro equipo pide entrar y no borra los datos', async () => {
  const ctx = await setupDb()
  const cloud = fakeCloud('papa@example.com')
  renderWith(ctx, <CloudGate cloud={cloud} store={emptyStore}><SyncState /></CloudGate>)
  await screen.findByText('ok')
  await ctx.repo.put('bills', { concept: 'Luz' } as never)
  await cloud.signOut()
  window.dispatchEvent(new Event('online'))
  expect(await screen.findByLabelText('Tu correo')).toBeInTheDocument()
  expect(await ctx.db.bills.count()).toBe(1)
  expect(await ctx.db.meta.get('email')).toBeUndefined()
})

test('una sesión vencida sin internet no se confunde con una cerrada', async () => {
  const session = (error: Error | null) => supabaseCloud({ auth: { getSession: async () => ({ data: { session: null }, error }) } } as unknown as SupabaseClient).sessionEmail()
  await expect(session(new AuthRetryableFetchError('Failed to fetch', 0))).rejects.toThrow('offline')
  expect(await session(null)).toBeNull()
})

test('un fallo del servidor no borra nada', async () => {
  const ctx = await setupDb()
  const cloud = fakeCloud('papa@example.com')
  renderWith(ctx, <CloudGate cloud={cloud} store={emptyStore}><SyncState /></CloudGate>)
  await screen.findByText('ok')
  const before = await ctx.db.categories.count()
  cloud.access = async () => { throw new Error('500') }
  window.dispatchEvent(new Event('online'))
  expect(await screen.findByText('error')).toBeInTheDocument()
  expect(await ctx.db.categories.count()).toBe(before)
})
function SyncState() {
  return <p>{useCloud()?.state}</p>
}

test('el respaldo no se muestra mientras funciona; si falla avisa con palabras y deja reintentar', async () => {
  const ctx = await setupDb()
  let broken = false
  const store: RemoteStore = { upsert: async () => {}, pullSince: async () => { if (broken) throw new Error('red'); return [] } }
  const Retry = () => <button type="button" onClick={() => useCloudRef.current?.syncNow()}>forzar</button>
  const useCloudRef: { current: ReturnType<typeof useCloud> } = { current: null }
  const Grab = () => { useCloudRef.current = useCloud(); return null }
  renderWith(ctx, <CloudGate cloud={fakeCloud('papa@example.com')} store={store}><Grab /><SyncNotice /><Retry /></CloudGate>)
  await screen.findByRole('button', { name: 'forzar' })
  expect(screen.queryByText(/No se pudo guardar la copia/)).toBeNull()
  broken = true
  await userEvent.click(screen.getByRole('button', { name: 'forzar' }))
  expect(await screen.findByText(/No se pudo guardar la copia en internet/)).toBeInTheDocument()
  broken = false
  await userEvent.click(await screen.findByRole('button', { name: 'Reintentar' }))
  await waitFor(() => expect(screen.queryByText(/No se pudo guardar la copia/)).toBeNull())
})
