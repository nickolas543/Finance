import { useState, type FormEvent } from 'react'
import { ACCOUNT_TYPES, balanceText, balanceTotals, parseBalance, sameName, type Balance } from '../../domain/accounts'
import { shortDate } from '../../domain/dates'
import { formatPEN, parseAmountToCents } from '../../domain/money'
import type { Account, Transfer } from '../../domain/types'
import { useApp, useRows } from '../AppContext'
import { Icon } from '../components/Icon'
import { Money } from '../components/Money'
import { SaveButton } from '../components/SaveButton'
import { toast } from '../toast'
import { useAccounts } from '../hooks/useAccounts'
import { t as tr, tk } from '../../i18n'

const TYPE_LABEL: Record<Account['type'], string> = { cash: tk('Efectivo'), bank: tk('Banco'), wallet: tk('Billetera'), card: tk('Tarjeta de crédito') }
const typeLabel = (type: Account['type']) => tr(TYPE_LABEL[type])
const asText = (cents: number) => (cents / 100).toFixed(2)

function AmountField({ label, value, onChange, autoFocus }: { label: string; value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input className="input" inputMode="decimal" value={value} onChange={e => onChange(e.target.value)} placeholder="0.00" autoComplete="off" autoFocus={autoFocus} />
    </label>
  )
}

/** Primera vez: cuánto hay hoy en cada lugar. */
function StartForm() {
  const { repo, today } = useApp()
  const [v, setV] = useState({ cash: '', bank: '', wallet: '', card: '' })
  const read = (s: string) => (s.trim() ? parseBalance(s) : undefined)
  const values = { cash: read(v.cash), bank: read(v.bank), wallet: read(v.wallet), card: read(v.card) }
  const some = Object.values(values).some(x => x !== undefined)
  const wrong = Object.values(values).some(x => x === null)
  const set = (k: keyof typeof v) => (s: string) => setV({ ...v, [k]: s })

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!some || wrong) return
    void repo.startAccounts({ cash: values.cash ?? 0, bank: values.bank ?? null, wallet: values.wallet ?? null, card: values.card ?? null }, today())
  }

  return (
    <form className="card" onSubmit={submit} aria-label={tr('Empezar con tus cuentas')}>
      <h2>{tr('¿Cuánto tienes hoy en cada lugar?')}</h2>
      <p className="list__sub accounts__intro">{tr('Deja en blanco lo que no uses. Finance no se conecta a tu banco ni a tu Yape: solo lleva la cuenta de lo que anotas.')}</p>
      <AmountField label={tr('Efectivo')} value={v.cash} onChange={set('cash')} />
      <AmountField label={tr('Banco (tarjeta de débito)')} value={v.bank} onChange={set('bank')} />
      <AmountField label={tr('Yape')} value={v.wallet} onChange={set('wallet')} />
      <AmountField label={tr('Tarjeta de crédito: cuánto debes')} value={v.card} onChange={set('card')} />
      <SaveButton className="btn--block" missing={wrong ? tr('Revisa los montos: escribe solo números, por ejemplo 250.50.') : some ? '' : tr('Escribe cuánto tienes en al menos un lugar.')}>{tr('Guardar saldos')}</SaveButton>
    </form>
  )
}

function NewAccount({ accounts, onDone }: { accounts: Account[]; onDone: () => void }) {
  const { repo } = useApp()
  const [type, setType] = useState<Account['type']>('bank')
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const cents = amount.trim() ? parseBalance(amount) : 0
  const taken = accounts.some(a => sameName(a.name, name))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (cents === null || !name.trim() || taken) return
    await repo.put<Account>('accounts', { name: name.trim(), type, initialCents: type === 'card' ? -cents : cents })
    toast(tr('Cuenta guardada'))
    onDone()
  }

  return (
    <form className="card" onSubmit={submit} aria-label={tr('Nueva cuenta')}>
      <h2>{tr('Nueva cuenta')}</h2>
      <label className="field">
        <span>{tr('Tipo')}</span>
        <select className="input" value={type} onChange={e => setType(e.target.value as Account['type'])}>
          {ACCOUNT_TYPES.map(([v, l]) => <option key={v} value={v}>{tr(l)}</option>)}
        </select>
      </label>
      <label className="field"><span>{tr('Nombre')}</span><input className="input" value={name} onChange={e => setName(e.target.value)} placeholder={tr('Ej: BCP, Plin, Visa')} autoComplete="off" /></label>
      {taken && <p className="neg" role="alert">{tr('Ya tienes una cuenta con ese nombre.')}</p>}
      <AmountField label={type === 'card' ? tr('Cuánto debes hoy') : tr('Cuánto tienes hoy')} value={amount} onChange={setAmount} />
      <div className="actions">
        <SaveButton missing={!name.trim() ? tr('Falta el nombre de la cuenta.') : taken ? tr('Ya tienes una cuenta con ese nombre.') : cents === null ? tr('Falta el monto. Escribe solo números, por ejemplo 25.50.') : ''}>{tr('Guardar cuenta')}</SaveButton>
        <button type="button" className="btn" onClick={onDone}>{tr('Cancelar')}</button>
      </div>
    </form>
  )
}

function TransferForm({ rows, onDone }: { rows: Balance[]; onDone: (done?: string) => void }) {
  const { repo, today } = useApp()
  // Lo más común es sacar del banco para tener efectivo.
  const start = rows.find(r => r.account.type === 'bank') ?? rows[0]
  const [from, setFrom] = useState(start.account.id)
  const [to, setTo] = useState(() => (rows.find(r => r.account.type === 'cash' && r !== start) ?? rows.find(r => r !== start)!).account.id)
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(today())
  const cents = parseAmountToCents(amount)
  const source = rows.find(r => r.account.id === from) ?? start
  const target = rows.find(r => r.account.id === to) ?? start
  const short = cents !== null && source.account.type !== 'card' && date === today() && cents > source.cents

  function choose(which: 'from' | 'to', id: string) {
    // Elegir la misma cuenta en los dos lados las intercambia.
    if (which === 'from') {
      if (id === to) setTo(from)
      setFrom(id)
    } else {
      if (id === from) setFrom(to)
      setTo(id)
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!cents || source === target) return
    await repo.put<Transfer>('transfers', { fromAccountId: source.account.id, toAccountId: target.account.id, amountCents: cents, date })
    onDone(tr('Pasaste {a} de {b} a {c}.', { a: formatPEN(cents), b: source.account.name, c: target.account.name }))
  }
  const options = rows.map(r => <option key={r.account.id} value={r.account.id}>{balanceText(r)}</option>)

  return (
    <form className="card" onSubmit={submit} aria-label={tr('Pasar dinero')}>
      <h2>{tr('Pasar dinero')}</h2>
      <label className="field"><span>{tr('Desde')}</span><select className="input" value={from} onChange={e => choose('from', e.target.value)}>{options}</select></label>
      <label className="field"><span>{tr('Hacia')}</span><select className="input" value={to} onChange={e => choose('to', e.target.value)}>{options}</select></label>
      <div className="row">
        <div className="grow"><AmountField label={tr('Monto')} value={amount} onChange={setAmount} autoFocus /></div>
        <label className="field grow"><span>{tr('Fecha')}</span><input className="input" type="date" value={date} max={today()} onChange={e => setDate(e.target.value || date)} /></label>
      </div>
      {short && <p className="level--near accounts__hint">{tr('Es más de lo que figura en {a}. Puedes guardarlo igual y corregir el saldo después.', { a: source.account.name })}</p>}
      <p className="list__sub accounts__hint">{tr('Solo lo anota aquí: el dinero lo mueves tú en tu banco o tu Yape.')}</p>
      <div className="actions">
        <SaveButton missing={cents ? '' : tr('Falta el monto. Escribe solo números, por ejemplo 25.50.')}>{tr('Guardar pase')}</SaveButton>
        <button type="button" className="btn" onClick={() => onDone()}>{tr('Cancelar')}</button>
      </div>
    </form>
  )
}

function FixBalance({ row, onDone }: { row: Balance; onDone: () => void }) {
  const { repo, today } = useApp()
  const { account, cents } = row
  const card = account.type === 'card'
  const [amount, setAmount] = useState(asText(Math.max(0, card ? -cents : cents)))
  const value = parseBalance(amount)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (value === null) return
    await repo.setBalance(account, card ? -value : value, today())
    toast(tr('Saldo corregido'))
    onDone()
  }

  return (
    <form onSubmit={submit} className="budget__form" aria-label={tr('Corregir saldo de {a}', { a: account.name })}>
      <AmountField label={card ? tr('¿Cuánto debes hoy en {a}?', { a: account.name }) : tr('¿Cuánto hay hoy en {a}?', { a: account.name })} value={amount} onChange={setAmount} autoFocus />
      <p className="list__sub accounts__hint">{tr('Solo cambia el saldo. No se anota como gasto ni como ingreso.')}</p>
      <div className="actions">
        <SaveButton className="btn--small" missing={value === null ? tr('Falta el monto. Escribe solo números, por ejemplo 25.50.') : ''}>{tr('Guardar saldo')}</SaveButton>
        <button type="button" className="btn btn--small" onClick={onDone}>{tr('Cancelar')}</button>
      </div>
    </form>
  )
}

function EditAccount({ account, accounts, isMain, onDone }: { account: Account; accounts: Account[]; isMain: boolean; onDone: () => void }) {
  const { repo } = useApp()
  const [name, setName] = useState(account.name)
  const [main, setMain] = useState(isMain)
  const [confirming, setConfirming] = useState(false)
  const taken = accounts.some(a => a.id !== account.id && sameName(a.name, name))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || taken) return
    await repo.put<Account>('accounts', { ...account, name: name.trim(), ...(main && !isMain ? { mainAt: new Date().toISOString() } : {}) })
    toast(tr('Cambios guardados'))
    onDone()
  }

  if (confirming)
    return (
      <div className="budget__form">
        <p>{tr('¿Eliminar {a}? Sus gastos e ingresos se conservan en Movimientos, pero su saldo deja de contar.', { a: account.name })}</p>
        <div className="actions">
          <button type="button" className="btn btn--small btn--danger" onClick={() => void repo.softDelete('accounts', account.id).then(() => toast(tr('Cuenta eliminada'), () => void repo.restore('accounts', account.id)))}>{tr('Sí, eliminar')}</button>
          <button type="button" className="btn btn--small" onClick={() => setConfirming(false)}>{tr('No')}</button>
        </div>
      </div>
    )
  return (
    <form onSubmit={submit} className="budget__form" aria-label={tr('Editar {a}', { a: account.name })}>
      <label className="field"><span>{tr('Nombre')}</span><input className="input" value={name} onChange={e => setName(e.target.value)} autoComplete="off" autoFocus /></label>
      {taken && <p className="neg" role="alert">{tr('Ya tienes una cuenta con ese nombre.')}</p>}
      {isMain ? (
        <p className="list__sub accounts__hint">{tr('Es tu cuenta principal: se usa cuando no dices con qué pagaste.')}</p>
      ) : (
        <label className="check"><input type="checkbox" checked={main} onChange={e => setMain(e.target.checked)} />{' '}{tr('Usar cuando no diga con qué pagué')}</label>
      )}
      <div className="actions">
        <SaveButton className="btn--small" missing={!name.trim() ? tr('Falta el nombre de la cuenta.') : taken ? tr('Ya tienes una cuenta con ese nombre.') : ''}>{tr('Guardar')}</SaveButton>
        <button type="button" className="btn btn--small" onClick={onDone}>{tr('Cancelar')}</button>
        {accounts.length > 1 && <button type="button" className="btn btn--small btn--danger" onClick={() => setConfirming(true)}>{tr('Eliminar')}</button>}
      </div>
    </form>
  )
}

function AccountRow({ row, isMain, accounts }: { row: Balance; isMain: boolean; accounts: Account[] }) {
  const [mode, setMode] = useState<'view' | 'fix' | 'edit'>('view')
  const { account, cents } = row
  const done = () => setMode('view')
  if (mode === 'fix') return <li><FixBalance row={row} onDone={done} /></li>
  if (mode === 'edit') return <li><EditAccount account={account} accounts={accounts} isMain={isMain} onDone={done} /></li>
  const owes = account.type === 'card' && cents < 0
  // El tipo solo se dice si el nombre no lo dice ya ("BCP · Banco", no "Banco · Banco").
  const sub = [sameName(account.name, typeLabel(account.type)) ? '' : typeLabel(account.type), isMain && accounts.length > 1 ? tr('Principal') : ''].filter(Boolean).join(' · ')
  return (
    <li className="list__stack">
      <div className="list__main">
        <p className="list__title">{account.name}</p>
        {sub && <p className="list__sub">{sub}</p>}
      </div>
      <span className={`list__amount${cents < 0 ? ' neg' : ''}`}>{owes && tr('Debes ')}<Money cents={owes ? -cents : cents} /></span>
      <div className="actions">
        <button type="button" className="btn btn--small" onClick={() => setMode('fix')} aria-label={tr('Corregir saldo de {a}', { a: account.name })}>{tr('Corregir saldo')}</button>
        <button type="button" className="btn btn--small" onClick={() => setMode('edit')} aria-label={tr('Editar {a}', { a: account.name })}>{tr('Editar')}</button>
      </div>
    </li>
  )
}

function RecentTransfers() {
  const { repo } = useApp()
  const transfers = useRows<Transfer>('transfers') ?? []
  const names = new Map((useRows<Account>('accounts', { includeDeleted: true }) ?? []).map(a => [a.id, a.name]))
  if (transfers.length === 0) return null
  const recent = [...transfers].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 10)
  const title = (t: Transfer) => `${names.get(t.fromAccountId) ?? tr('Cuenta eliminada')} a ${names.get(t.toAccountId) ?? tr('Cuenta eliminada')}`
  return (
    <div className="card">
      <h2>{tr('Últimos pases')}</h2>
      <ul className="list accounts__passes" aria-label={tr('Últimos pases')}>
        {recent.map(t => (
          <li key={t.id}>
            <div className="list__main"><p className="list__title">{title(t)}</p><p className="list__sub">{shortDate(t.date)}</p></div>
            <span className="list__amount"><Money cents={t.amountCents} /></span>
            <button type="button" className="btn btn--small" onClick={() => void repo.softDelete('transfers', t.id)} aria-label={tr('Deshacer pase de {a}', { a: title(t) })}>{tr('Deshacer')}</button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Accounts() {
  const data = useAccounts()
  const [form, setForm] = useState<'none' | 'new' | 'transfer'>('none')
  const [done, setDone] = useState('')
  if (!data) return <p className="loading">{tr('Cargando…')}</p>
  if (!data.configured) return <section><h1>{tr('Cuentas')}</h1><StartForm /></section>

  const { rows } = data
  const accounts = rows.map(r => r.account)
  const total = balanceTotals(rows)
  const open = (f: 'new' | 'transfer') => {
    setDone('')
    setForm(f)
  }

  return (
    <section>
      <h1>{tr('Cuentas')}</h1>
      <p className="lead">{tr('Dónde está tu dinero. El saldo sube y baja solo con lo que anotas.')}</p>
      <div className="card" aria-label={tr('Total en tus cuentas')}>
        <h2>{tr('Tienes en total')}</h2>
        <p className="budget__total"><Money cents={total.haveCents} /></p>
        {total.oweCents > 0 && <p className="list__sub">{tr('Debes en tarjetas de crédito')}{' '}<Money cents={total.oweCents} /></p>}
      </div>

      {done && <p className="done accounts__done" role="status"><Icon name="check" />{done}</p>}
      {form === 'new' && <NewAccount accounts={accounts} onDone={() => setForm('none')} />}
      {form === 'transfer' && <TransferForm rows={rows} onDone={msg => { setForm('none'); setDone(msg ?? '') }} />}
      {form === 'none' && (
        <div className="actions accounts__actions">
          {rows.length > 1 && <button type="button" className="btn btn--primary" onClick={() => open('transfer')}><Icon name="swap" size={20} />{' '}{tr('Pasar dinero')}</button>}
          <button type="button" className="btn" onClick={() => open('new')}><Icon name="plus" size={20} />{' '}{tr('Nueva cuenta')}</button>
        </div>
      )}

      <div className="card">
        <h2>{tr('Tus cuentas')}</h2>
        <ul className="list" aria-label={tr('Tus cuentas')}>
          {rows.map((r, i) => <AccountRow key={r.account.id} row={r} isMain={i === 0} accounts={accounts} />)}
        </ul>
      </div>
      <RecentTransfers />
    </section>
  )
}
