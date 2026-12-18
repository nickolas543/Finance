import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CloudGate } from './CloudGate'
import { renderWith, setupDb } from '../test/render'
import type { CloudClient } from '../data/supabase'
import type { RemoteStore } from '../data/sync'

function fakeCloud(email: string | null = null): CloudClient & { accounts: Map<string, string> } {
  let session = email
  const accounts = new Map<string, string>([['papa@example.com', 'clave-segura']])
  const c = {
    accounts,
    sessionEmail: async () => session,
    signIn: async (e: string, p: string) => {
      if (accounts.get(e) !== p) throw new Error('invalid_credentials')
      session = e
    },
    signUp: async (e: string, p: string) => {
      if (accounts.has(e)) throw new Error('user_already_exists')
      accounts.set(e, p)
      session = e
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
  await userEvent.type(screen.getByLabelText('Contraseña'), 'corta')
  expect(screen.getByRole('button', { name: 'Crear cuenta' })).toBeDisabled()
  await userEvent.clear(screen.getByLabelText('Contraseña'))
  await userEvent.type(screen.getByLabelText('Contraseña'), 'nueva-clave-1')
  await userEvent.type(screen.getByLabelText('Repite la contraseña'), 'otra-cosa-22')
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
