export type PushRow = { endpoint: string; household_id: string; p256dh: string; auth: string }
export type ReminderResult = 'ok' | 'denied' | 'unsupported'

export function urlBase64ToUint8Array(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4)
  const raw = atob((base64url + pad).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

export function subscriptionRow(sub: PushSubscriptionJSON, householdId: string): PushRow {
  return { endpoint: sub.endpoint ?? '', household_id: householdId, p256dh: sub.keys?.p256dh ?? '', auth: sub.keys?.auth ?? '' }
}

export function pushSupported(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

/** Pide permiso, suscribe este dispositivo y lo guarda en la nube. */
export async function enableReminders(opts: { save: (row: PushRow) => Promise<void>; householdId: string; vapidKey: string }): Promise<ReminderResult> {
  if (!opts.vapidKey || !pushSupported()) return 'unsupported'
  if ((await Notification.requestPermission()) !== 'granted') return 'denied'
  const reg = await navigator.serviceWorker.ready
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(opts.vapidKey) }))
  await opts.save(subscriptionRow(sub.toJSON(), opts.householdId))
  return 'ok'
}
