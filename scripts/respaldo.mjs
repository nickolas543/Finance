// Copia de seguridad de toda la nube en respaldos/AAAA-MM-DD-HHMM.json, comprobada al terminar.
//   npm run respaldo
// Guarda los últimos 30 días (es lo que promete la política de privacidad). No incluye contraseñas.
import { PGlite } from '@electric-sql/pglite'
import { execSync } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs'

const TABLES = ['households', 'household_members', 'categories', 'accounts', 'movements', 'debts', 'debt_payments', 'bills', 'transfers', 'goals', 'goal_deposits', 'activation_codes']
const sql = `select json_build_object('users', (select coalesce(json_agg(json_build_object('id', id, 'email', email, 'created_at', created_at)), '[]') from auth.users), ${TABLES.map(t => `'${t}', (select coalesce(json_agg(t), '[]') from public.${t} t)`).join(', ')}) as data`
const out = execSync(`npx supabase db query --remote --read-only "${sql}"`, { encoding: 'utf8', maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'inherit'] })
const data = JSON.parse(out.slice(out.indexOf('{'))).rows[0].data

mkdirSync('respaldos', { recursive: true })
const stamp = new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 16).replace('T', '-').replace(':', '')
const file = `respaldos/${stamp}.json`
writeFileSync(file, JSON.stringify(data))

// Un respaldo que no se puede restaurar no sirve: se restaura en una base temporal y se compara.
const db = new PGlite()
await db.exec(`create schema auth; create table auth.users (id uuid primary key, email text, created_at timestamptz);
  create function auth.uid() returns uuid language sql as $$ select null::uuid $$; create role authenticated;`)
for (const m of ['0001_init.sql', '0003_accounts.sql', '0004_budgets.sql', '0005_transfers.sql', '0006_goals.sql', '0007_dollars.sql', '0008_newest_wins.sql']) await db.exec(readFileSync(`supabase/migrations/${m}`, 'utf8'))
const saved = JSON.parse(readFileSync(file, 'utf8'))
await db.query('insert into auth.users select * from json_populate_recordset(null::auth.users, $1::json)', [JSON.stringify(saved.users)])
for (const t of TABLES) {
  await db.query(`insert into ${t} select * from json_populate_recordset(null::${t}, $1::json)`, [JSON.stringify(saved[t])])
  const n = (await db.query(`select count(*)::int as n from ${t}`)).rows[0].n
  if (n !== data[t].length) throw new Error(`El respaldo de ${t} no coincide: ${n} de ${data[t].length}`)
}
await db.close()

for (const f of readdirSync('respaldos')) if (Date.now() - statSync(`respaldos/${f}`).mtimeMs > 30 * 86_400_000) unlinkSync(`respaldos/${f}`)
console.log(`Respaldo comprobado: ${file} (${data.users.length} cuentas, ${data.movements.length} movimientos, ${data.debts.length} deudas, ${data.bills.length} pagos)`)
