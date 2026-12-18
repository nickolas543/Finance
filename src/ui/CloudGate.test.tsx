import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CloudGate } from './CloudGate'
import { renderWith, setupDb } from '../test/render'
import type { CloudClient } from '../data/supabase'
import type { RemoteStore } from '../data/sync'

function fakeCloud(email: string | null = null): CloudClient & { sent: string[] } {
  let session = email
  const c = {
    sent: [] as string[],
    sessionEmail: async () => session,
    sendCode: async (e: string) => { c.sent.push(e) },
    verifyCode: async (_e: string, code: string) => {
      if (code !== '123456') throw new Error('Token has expired or is invalid')
      session = _e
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

test('pide correo, envía código y entra', async () => {
  const ctx = await setupDb()
  const cloud = fakeCloud()
  renderWith(ctx, <CloudGate cloud={cloud} store={emptyStore}><p>app</p></CloudGate>)
  await userEvent.type(await screen.findByLabelText('Tu correo'), 'papa@example.com')
  await userEvent.click(screen.getByRole('button', { name: 'Enviarme un código' }))
  expect(cloud.sent).toEqual(['papa@example.com'])
  await userEvent.type(await screen.findByLabelText('Código de 6 dígitos'), '000000')
  await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
  expect(await screen.findByText(/código no es válido/i)).toBeInTheDocument()
  await userEvent.clear(screen.getByLabelText('Código de 6 dígitos'))
  await userEvent.type(screen.getByLabelText('Código de 6 dígitos'), '123456')
  await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
  expect(await screen.findByText('app')).toBeInTheDocument()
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
