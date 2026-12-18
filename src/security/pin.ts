// PIN local: se guarda solo un hash PBKDF2-SHA256 con sal aleatoria.

export type StoredPin = { hash: string; salt: string }

const ITERATIONS = 150_000

const toB64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b)))
const fromB64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0))

async function derive(pin: string, salt: Uint8Array): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: ITERATIONS }, key, 256)
  return toB64(bits)
}

export async function hashPin(pin: string, salt: Uint8Array = crypto.getRandomValues(new Uint8Array(16))): Promise<StoredPin> {
  return { hash: await derive(pin, salt), salt: toB64(salt) }
}

export async function verifyPin(pin: string, stored: StoredPin): Promise<boolean> {
  return (await derive(pin, fromB64(stored.salt))) === stored.hash
}
