import type { BudgetRow } from '../domain/budget'
import type { Bill } from '../domain/types'
import { cancelNativeReminders, runBudgetNotices, runNativeReminders } from './native'

const calls: string[] = []
let saved: { id: number; body: string; schedule: { at: { date: string } }; sourceJson: string }[] = []

vi.mock('@tauri-apps/api/core', () => ({
  invoke: async (cmd: string, args: { notifications: typeof saved }) => {
    calls.push(cmd)
    saved = args.notifications
  },
}))
vi.mock('@tauri-apps/plugin-notification', () => ({
  Importance: { High: 4 },
  isPermissionGranted: async () => true,
  createChannel: async () => {},
  cancelAll: async () => {
    calls.push('cancelAll')
    saved = []
  },
  sendNotification: () => calls.push('ahora'),
}))

const bill = (over: Partial<Bill> = {}): Bill =>
  ({ id: 'luz', concept: 'Luz', amountCents: 12000, categoryId: 'c', dueDate: '2026-12-19', recurrence: 'none', anchorDay: 19, remindDays: [1, 0], status: 'pending', deletedAt: null, ...over }) as Bill
const now = new Date('2026-12-18T15:00:00Z')

beforeEach(() => {
  Object.assign(window, { __TAURI_INTERNALS__: {} })
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Linux; Android 16)')
  localStorage.clear()
  calls.length = 0
  saved = []
})
afterEach(() => {
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__')
  vi.restoreAllMocks()
})

test('en el celular deja los avisos anotados para poder cancelarlos y recuperarlos al reiniciar', async () => {
  await runNativeReminders([bill()], '2026-12-18', now)
  expect(calls).toEqual(['cancelAll', 'plugin:notification|batch', 'ahora'])
  expect(saved.map(n => n.schedule.at.date)).toEqual(['2026-12-19T13:00:00.000Z'])
  expect(JSON.parse(saved[0].sourceJson)).toMatchObject({ id: saved[0].id, body: 'Hoy vence Luz · S/ 120.00', icon: 'ic_aviso' })
})

test('un pago ya pagado deja de avisar, aunque los cambios lleguen seguidos', async () => {
  await Promise.all([runNativeReminders([bill()], '2026-12-18', now), runNativeReminders([bill({ status: 'paid' })], '2026-12-18', now)])
  expect(saved).toEqual([])
})

test('al salir de la cuenta no queda ningún aviso', async () => {
  const running = runNativeReminders([bill()], '2026-12-18', now)
  await cancelNativeReminders()
  await running
  expect(saved).toEqual([])
})

test('el aviso de presupuesto sale una sola vez aunque se sigan anotando gastos', async () => {
  const row = { category: { id: 'c', name: 'Comida' }, spentCents: 51000, budgetCents: 60000, pct: 85, leftCents: 9000, level: 'near' } as BudgetRow
  await Promise.all([runBudgetNotices([row], '2026-12'), runBudgetNotices([{ ...row, pct: 86 }], '2026-12')])
  expect(calls).toEqual(['ahora'])
})
