// Genera códigos de activación de un solo uso. Cada venta es un pago único: el código no vence.
//   npm run codigos -- <cantidad> siempre "nota"     ej: npm run codigos -- 1 siempre "Familia Ramos"
// En lugar de "siempre" acepta un número de días, por si quieres prestar la app un tiempo.
// Los códigos se muestran una sola vez: en la nube solo se guarda su huella.
import { createHash, randomInt } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const FOREVER = 36500 // 100 años: la app lo muestra como "sin vencimiento" (ver src/domain/access.ts)
const [count = '1', days = 'siempre', note = ''] = process.argv.slice(2)
const n = Number(count), d = days === 'siempre' ? FOREVER : Number(days)
if (!Number.isInteger(n) || n < 1 || n > 200 || !Number.isInteger(d) || d < 1 || d > FOREVER) {
  console.error('Uso: npm run codigos -- <cantidad 1-200> <siempre | días> "nota"')
  process.exit(1)
}
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // sin 0/O ni 1/I/L, que se confunden
const raw = () => Array.from({ length: 12 }, () => ABC[randomInt(ABC.length)]).join('')
const codes = Array.from({ length: n }, raw)
const safeNote = note.replace(/'/g, "''").slice(0, 120)
const values = codes.map(c => `('${createHash('sha256').update(c).digest('hex')}', ${d}, '${safeNote}')`).join(',\n')

const dir = mkdtempSync(join(tmpdir(), 'finance-'))
const file = join(dir, 'codigos.sql')
writeFileSync(file, `insert into public.activation_codes (code_hash, days, note) values\n${values};`)
console.log('Supabase pedirá confirmar el cambio: responde y.')
const r = spawnSync(`npx supabase db query --remote --file "${file}"`, { shell: true, stdio: 'inherit' })
rmSync(dir, { recursive: true, force: true })
if (r.status !== 0) {
  console.error('\nNo se guardaron los códigos. No entregues ninguno.')
  process.exit(1)
}
console.log(`\n${n} código(s) ${d === FOREVER ? 'sin vencimiento' : `de ${d} días`}${note ? ` (${note})` : ''}:\n`)
for (const c of codes) console.log('  ' + c.match(/.{4}/g).join('-'))
console.log('\nCópialos ahora: no se pueden volver a ver.')
