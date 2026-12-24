// Prueba real contra la nube: dos cuentas nuevas intentan ver y tocar los datos de la otra.
// Crea las cuentas con alias del correo de Finance y las elimina al terminar.
// Solo funciona mientras la confirmación de correo está apagada.
import { createClient } from '@supabase/supabase-js'
import { randomBytes, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'

const env = Object.fromEntries(readFileSync('.env.local', 'utf8').split(/\r?\n/).filter(l => l.includes('=')).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).replace(/^"|"$/g, '')]))
const client = () => createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_KEY, { auth: { persistSession: false } })
const run = randomBytes(4).toString('hex')
const TABLES = ['categories', 'accounts', 'movements', 'debts', 'debt_payments', 'bills', 'transfers', 'goals', 'goal_deposits']
let failed = 0
const check = (name, ok, extra = '') => { if (!ok) failed++; console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${ok ? '' : ' ' + extra}`) }
const must = ({ data, error }) => { if (error) throw new Error(error.code ? `${error.code}: ${error.message}` : error.message); return data }

async function account(tag) {
  const sb = client(), email = `financee0611+${tag}-${run}@gmail.com`, password = randomBytes(18).toString('base64url')
  const { user, session } = must(await sb.auth.signUp({ email, password }))
  const acc = { sb, email, password, id: user.id, alive: true }
  if (!session) throw new Error('La confirmación de correo está activa')
  acc.home = must(await sb.rpc('join_or_create_household', { local_id: randomUUID() }))
  return acc
}
const now = () => new Date().toISOString()
const base = h => ({ id: randomUUID(), household_id: h, created_at: now(), updated_at: now() })
const rowsFor = h => {
  const x = randomUUID()
  return {
    categories: { ...base(h), name: 'Comida', icon: '•', color: '#000', kind: 'expense' },
    accounts: { ...base(h), name: 'Efectivo', type: 'cash' },
    movements: { ...base(h), kind: 'expense', amount_cents: 5000, date: '2026-12-18', category_id: x, account_id: x, source: 'quick', description: 'secreto' },
    debts: { ...base(h), counterparty: 'Banco', direction: 'i_owe', original_cents: 5000, start_date: '2026-12-18' },
    debt_payments: { ...base(h), debt_id: x, amount_cents: 100, date: '2026-12-18', account_id: x },
    bills: { ...base(h), concept: 'Luz', amount_cents: 100, category_id: x, due_date: '2026-12-20', recurrence: 'none', anchor_day: 20, status: 'pending' },
    transfers: { ...base(h), from_account_id: x, to_account_id: randomUUID(), amount_cents: 100, date: '2026-12-18' },
    goals: { ...base(h), name: 'Universidad', target_cents: 300000, due_date: '2027-03-15' },
    goal_deposits: { ...base(h), goal_id: x, amount_cents: 100, date: '2026-12-18' },
  }
}

const made = []
try {
  const a = await account('a'); made.push(a)
  const b = await account('b'); made.push(b)
  check('cada cuenta tiene su propio hogar', a.home !== b.home)
  const own = rowsFor(a.home)
  for (const t of TABLES) must(await a.sb.from(t).insert(own[t]))

  for (const t of TABLES) {
    const seen = must(await b.sb.from(t).select('id'))
    check(`${t}: B no ve nada de A`, seen.length === 0)
    const ins = await b.sb.from(t).insert({ ...own[t], id: randomUUID() })
    check(`${t}: B no puede escribir en el hogar de A`, !!ins.error)
    const steal = await b.sb.from(t).upsert({ ...own[t], household_id: b.home })
    check(`${t}: B no puede apropiarse de una fila de A`, !!steal.error)
    const del = must(await b.sb.from(t).delete().eq('id', own[t].id).select('id'))
    check(`${t}: B no puede borrar lo de A`, del.length === 0)
    const anon = await client().from(t).select('id')
    check(`${t}: sin sesión no se ve nada`, !!anon.error || anon.data.length === 0)
    check(`${t}: A conserva lo suyo`, must(await a.sb.from(t).select('id')).length === 1)
  }
  check('B no ve el hogar de A', must(await b.sb.from('households').select('id')).every(h => h.id === b.home))
  check('B recibe su propio hogar aunque pida el de A', must(await b.sb.rpc('join_or_create_household', { local_id: a.home })) === b.home)
  const trial = must(await b.sb.from('households').select('trial_ends_at, paid_until').single())
  const days = (Date.parse(trial.trial_ends_at) - Date.now()) / 86_400_000
  check('la cuenta nueva tiene 30 días de prueba', days > 29.9 && days < 30.1 && trial.paid_until === null, String(days))
  const cheat = await b.sb.from('households').update({ paid_until: '2099-01-01' }).eq('id', b.home).select('id')
  check('B no puede alargar su plan', !!cheat.error || cheat.data.length === 0)
  check('nadie lee los códigos', !!(await b.sb.from('activation_codes').select('*')).error)
  check('un código inventado se rechaza', (await b.sb.rpc('redeem_code', { code: 'AAAA-BBBB-CCCC' })).error?.message === 'invalid_code')

  must(await a.sb.from('movements').upsert({ ...own.movements, description: 'viejo', updated_at: '2000-01-01T00:00:00Z' }))
  const phone2 = client()
  must(await phone2.auth.signInWithPassword({ email: a.email, password: a.password }))
  check('A entra en otro equipo y ve sus datos, sin que uno viejo los pise', must(await phone2.from('movements').select('description'))[0]?.description === 'secreto')

  must(await b.sb.rpc('delete_my_account')); b.alive = false
  check('B elimina su cuenta y ya no puede entrar', !!(await client().auth.signInWithPassword({ email: b.email, password: b.password })).error)
  check('los datos de A siguen intactos', must(await a.sb.from('movements').select('id')).length === 1)
} finally {
  for (const x of made) if (x.alive) {
    const { error } = await x.sb.rpc('delete_my_account')
    check('limpieza de la cuenta de prueba', !error, `${x.email}: ${error?.message}`)
  }
}
console.log(failed ? `\n${failed} comprobaciones fallaron` : '\nTodo correcto')
process.exitCode = failed ? 1 : 0
