import { useState, type FormEvent } from 'react'
import { isOverdue } from '../../domain/bills'
import { sortCategories } from '../../domain/categories'
import { daysBetween, daysInMonth, monthName, type Recurrence } from '../../domain/dates'
import { parseAmountToCents } from '../../domain/money'
import type { Bill, Category } from '../../domain/types'
import { useApp, useRows } from '../AppContext'
import { useAccountChoices } from '../hooks/useAccounts'
import { Money } from '../components/Money'
import { Icon } from '../components/Icon'

const REPEAT: [Recurrence, string][] = [['none', 'No se repite'], ['weekly', 'Cada semana'], ['monthly', 'Cada mes'], ['yearly', 'Cada año']]
export const DEFAULT_REMIND_DAYS = [3, 1, 0]

function NewBillForm({ cats, onDone }: { cats: Category[]; onDone: () => void }) {
  const { repo, db, today } = useApp()
  const expense = cats.filter(c => c.kind === 'expense')
  const [concept, setConcept] = useState('')
  const [amount, setAmount] = useState('')
  const [categoryId, setCategoryId] = useState(expense[0]?.id ?? '')
  const [due, setDue] = useState(today())
  const [recurrence, setRecurrence] = useState<Recurrence>('monthly')
  const cents = parseAmountToCents(amount)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!cents || !concept.trim() || !categoryId) return
    const remind = (await db.meta.get('remindDays'))?.value as number[] | undefined
    await repo.put<Bill>('bills', {
      concept: concept.trim(),
      amountCents: cents,
      categoryId,
      dueDate: due,
      recurrence,
      anchorDay: Number(due.slice(8, 10)),
      remindDays: remind ?? DEFAULT_REMIND_DAYS,
      status: 'pending',
    })
    onDone()
  }

  return (
    <form className="card" onSubmit={submit} aria-label="Nuevo pago">
      <h2>Nuevo pago</h2>
      <label className="field"><span>Concepto</span><input className="input" value={concept} onChange={e => setConcept(e.target.value)} placeholder="Pensión, luz, plan del celular…" /></label>
      <div className="row">
        <label className="field grow"><span>Monto</span><input className="input" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></label>
        <label className="field grow"><span>Fecha límite</span><input className="input" type="date" value={due} onChange={e => setDue(e.target.value || due)} /></label>
      </div>
      <div className="row">
        <label className="field grow">
          <span>Categoría</span>
          <select className="input" value={categoryId} onChange={e => setCategoryId(e.target.value)}>
            {expense.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="field grow">
          <span>¿Se repite?</span>
          <select className="input" value={recurrence} onChange={e => setRecurrence(e.target.value as Recurrence)}>
            {REPEAT.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </div>
      <div className="actions">
        <button type="submit" className="btn btn--primary" disabled={!cents || !concept.trim()}>Guardar pago</button>
        <button type="button" className="btn" onClick={onDone}>Cancelar</button>
      </div>
    </form>
  )
}

function dueText(b: Bill, today: string): string {
  const d = daysBetween(today, b.dueDate)
  if (d < 0) return `Venció hace ${-d} ${d === -1 ? 'día' : 'días'} (${b.dueDate})`
  if (d === 0) return 'Vence hoy'
  if (d === 1) return 'Vence mañana'
  return `Vence en ${d} días (${b.dueDate})`
}

function Calendar({ bills, today }: { bills: Bill[]; today: string }) {
  const [ym, setYm] = useState({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) })
  const first = new Date(Date.UTC(ym.y, ym.m - 1, 1)).getUTCDay()
  const offset = (first + 6) % 7 // semana empieza en lunes
  const days = daysInMonth(ym.y, ym.m)
  const prefix = `${ym.y}-${String(ym.m).padStart(2, '0')}-`
  const shift = (n: number) => setYm(({ y, m }) => { const t = y * 12 + (m - 1) + n; return { y: Math.floor(t / 12), m: (t % 12) + 1 } })

  return (
    <div className="card">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: '0.6rem' }}>
        <button type="button" className="btn btn--small" aria-label="Mes anterior" onClick={() => shift(-1)}>◀</button>
        <h2 style={{ margin: 0, textTransform: 'capitalize' }}>{monthName(ym.m)} {ym.y}</h2>
        <button type="button" className="btn btn--small" aria-label="Mes siguiente" onClick={() => shift(1)}>▶</button>
      </div>
      <div className="cal">
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => <div key={i} className="cal__head">{d}</div>)}
        {Array.from({ length: offset }, (_, i) => <div key={`e${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const date = `${prefix}${String(i + 1).padStart(2, '0')}`
          const items = bills.filter(b => b.dueDate === date)
          return (
            <div key={date} className={`cal__day${date === today ? ' cal__day--today' : ''}`} aria-label={`${i + 1} de ${monthName(ym.m)}`}>
              <b>{i + 1}</b>
              {items.map(b => (
                <span key={b.id} className={`cal__mark${isOverdue(b, today) ? ' cal__mark--overdue' : ''}`} title={b.concept}>
                  {b.concept}
                </span>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function Bills() {
  const { repo, today } = useApp()
  const bills = useRows<Bill>('bills')
  const cats = sortCategories(useRows<Category>('categories') ?? [])
  const [view, setView] = useState<'list' | 'calendar'>('list')
  const [creating, setCreating] = useState(false)
  const accounts = useAccountChoices()
  const [paying, setPaying] = useState<string | null>(null)
  if (!bills) return <p className="loading">Cargando…</p>

  const t = today()
  const pending = bills.filter(b => b.status === 'pending').sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const paid = bills.filter(b => b.status === 'paid').sort((a, b) => b.dueDate.localeCompare(a.dueDate)).slice(0, 10)

  return (
    <section>
      <h1>Pagos</h1>
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={view === 'list'} onClick={() => setView('list')}>Lista</button>
        <button type="button" role="tab" aria-selected={view === 'calendar'} onClick={() => setView('calendar')}>Calendario</button>
      </div>
      {creating ? (
        <NewBillForm cats={cats} onDone={() => setCreating(false)} />
      ) : (
        <button type="button" className="btn btn--primary btn--block" style={{ marginBottom: '1rem' }} onClick={() => setCreating(true)}><Icon name="plus" size={20} /> Nuevo pago</button>
      )}

      {view === 'calendar' ? (
        <Calendar bills={bills} today={t} />
      ) : (
        <>
          <div className="card">
            <h2>Pendientes</h2>
            {pending.length === 0 ? <p className="empty">No hay pagos pendientes.</p> : (
              <ul className="list" aria-label="Pagos pendientes">
                {pending.map(b => (
                  <li key={b.id} className={`list__stack${isOverdue(b, t) ? ' overdue' : ''}`}>
                    <div className="list__main">
                      <p className="list__title">{b.concept}</p>
                      <p className="list__sub">{dueText(b, t)}{b.recurrence !== 'none' && ' · se repite'}</p>
                    </div>
                    <span className="list__amount"><Money cents={b.amountCents} /></span>
                    {paying === b.id ? (
                      <div className="actions" role="group" aria-label={`¿Con qué pagaste ${b.concept}?`}>
                        <span className="list__sub actions__ask">¿Con qué pagaste?</span>
                        {accounts.map(a => <button key={a.id} type="button" className="btn btn--small" onClick={() => { setPaying(null); void repo.payBill(b.id, t, a.id) }}>{a.name}</button>)}
                        <button type="button" className="btn btn--small" onClick={() => setPaying(null)}>Cancelar</button>
                      </div>
                    ) : (
                      <div className="actions">
                        <button type="button" className="btn btn--small btn--primary" onClick={() => (accounts.length > 0 ? setPaying(b.id) : void repo.payBill(b.id, t))}>Marcar pagado</button>
                        <button type="button" className="btn btn--small" aria-label={`Eliminar ${b.concept}`} onClick={() => void repo.softDelete('bills', b.id)}>Eliminar</button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
          {paid.length > 0 && (
            <div className="card">
              <h2>Pagados recientemente</h2>
              <ul className="list">
                {paid.map(b => (
                  <li key={b.id}>
                    <div className="list__main"><p className="list__title">{b.concept}</p><p className="list__sub">{b.dueDate}</p></div>
                    <span className="list__amount"><Money cents={b.amountCents} /></span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  )
}
