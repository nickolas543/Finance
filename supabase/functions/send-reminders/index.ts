// Supabase Edge Function (Deno): envía los recordatorios de pagos por push.
// La llama pg_cron cada día a las 08:00 de Lima (ver migrations/0002_cron.sql).
// Secretos: CRON_SECRET, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:...).
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY los pone Supabase.
import { createClient } from '@supabase/supabase-js'
// @ts-types="@types/web-push"
import webpush from 'web-push'
import { buildNotifications, limaToday, type BillRow } from './logic.ts'

const env = (k: string) => Deno.env.get(k) ?? ''

Deno.serve(async req => {
  if (req.headers.get('x-cron-secret') !== env('CRON_SECRET') || !env('CRON_SECRET')) return new Response('forbidden', { status: 403 })

  webpush.setVapidDetails(env('VAPID_SUBJECT'), env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'))
  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } })

  const today = limaToday(new Date())
  const { data: bills, error } = await db
    .from('bills')
    .select('household_id, concept, amount_cents, due_date, remind_days, status, deleted_at')
    .eq('status', 'pending')
    .is('deleted_at', null)
    .gte('due_date', today)
  if (error) return new Response(error.message, { status: 500 })

  let sent = 0
  for (const notice of buildNotifications((bills ?? []) as BillRow[], today)) {
    const { data: subs } = await db.from('push_subscriptions').select('endpoint, p256dh, auth').eq('household_id', notice.householdId)
    for (const s of subs ?? []) {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ title: notice.title, body: notice.body }),
          { TTL: 60 * 60 * 12 },
        )
        sent++
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode
        // 404/410: el navegador anuló la suscripción; se borra.
        if (status === 404 || status === 410) await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint)
      }
    }
  }
  return Response.json({ today, sent })
})
