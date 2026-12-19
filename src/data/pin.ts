// El PIN acompaña a la cuenta: se crea una vez y vale en cualquier equipo, también tras cerrar sesión.
// Nunca viajan los números, solo la huella de security/pin.ts.
import type { StoredPin } from '../security/pin'
import type { FinanzasDB } from './db'
import type { CloudClient } from './supabase'

type PinCloud = Pick<CloudClient, 'pin' | 'knownPin' | 'savePin'>

const localPin = async (db: FinanzasDB) => (await db.meta.get('pin'))?.value as StoredPin | undefined
export const pinPending = async (db: FinanzasDB) => (await db.meta.get('pinDirty'))?.value === true

/** Guarda el PIN en el equipo y lo deja marcado para subirlo a la cuenta. */
export async function savePin(db: FinanzasDB, pin: StoredPin): Promise<void> {
  await db.meta.bulkPut([{ key: 'pin', value: pin }, { key: 'pinDirty', value: true }])
}

async function upload(db: FinanzasDB, cloud: PinCloud, pin: StoredPin): Promise<void> {
  await cloud.savePin(pin)
  await db.transaction('rw', db.meta, async () => {
    // Si lo cambiaron mientras subía, el nuevo sigue pendiente.
    if ((await localPin(db))?.hash === pin.hash) await db.meta.delete('pinDirty')
  })
}

export async function pushPin(db: FinanzasDB, cloud: PinCloud): Promise<void> {
  const pin = await localPin(db)
  if (pin && (await pinPending(db))) await upload(db, cloud, pin)
}

/** Al abrir la app: trae el PIN de la cuenta o, si la cuenta aún no tiene, sube el de este equipo. */
export async function syncPin(db: FinanzasDB, cloud: PinCloud): Promise<void> {
  const pin = await localPin(db)
  if (pin && (await pinPending(db))) return upload(db, cloud, pin)
  let remote: StoredPin | null
  try {
    remote = await cloud.pin()
  } catch (e) {
    if (pin) throw e
    // Recién entró y falló la red: la sesión ya trae el PIN, así no se le pide crear otro.
    remote = await cloud.knownPin()
  }
  if (remote) await db.meta.put({ key: 'pin', value: remote })
  else if (pin) await upload(db, cloud, pin)
}
