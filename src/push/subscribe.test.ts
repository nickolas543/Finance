import { enableReminders, subscriptionRow, urlBase64ToUint8Array } from './subscribe'

test('decodifica la clave VAPID en base64url', () => {
  expect(Array.from(urlBase64ToUint8Array('AQID_-8'))).toEqual([1, 2, 3, 255, 239])
})

test('arma la fila para la tabla push_subscriptions', () => {
  expect(subscriptionRow({ endpoint: 'https://push/x', keys: { p256dh: 'P', auth: 'A' } }, 'h1')).toEqual({
    endpoint: 'https://push/x', household_id: 'h1', p256dh: 'P', auth: 'A',
  })
})

test('sin soporte de push responde unsupported', async () => {
  expect(await enableReminders({ save: async () => {}, householdId: 'h1', vapidKey: 'AQID' })).toBe('unsupported')
})

test('sin clave VAPID responde unsupported', async () => {
  expect(await enableReminders({ save: async () => {}, householdId: 'h1', vapidKey: '' })).toBe('unsupported')
})
