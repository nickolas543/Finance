import { useState, type FormEvent } from 'react'
import { budgetRows, budgetTotal, leftText, usualMonthly, type BudgetRow } from '../../domain/budget'
import { sortCategories } from '../../domain/categories'
import { daysBetween, monthName, periodOf, periodRange } from '../../domain/dates'
import { formatPEN, parseAmountToCents } from '../../domain/money'
import type { Category, Movement } from '../../domain/types'
import { useApp, useRows } from '../AppContext'
import { BudgetBar } from '../components/BudgetBar'
import { Money } from '../components/Money'

function LimitForm({ category, usual, onDone }: { category: Category; usual: number | null; onDone: () => void }) {
  const { repo } = useApp()
  const [amount, setAmount] = useState(category.budgetCents ? (category.budgetCents / 100).toFixed(2) : '')
  const cents = parseAmountToCents(amount)

  async function save(budgetCents: number | null) {
    await repo.put<Category>('categories', { ...category, budgetCents })
    onDone()
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    if (cents) void save(cents)
  }

  return (
    <form onSubmit={submit} className="budget__form" aria-label={`Límite de ${category.name}`}>
      <label className="field">
        <span>Límite al mes para {category.name}</span>
        <input className="input" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="Ej: 600" autoComplete="off" autoFocus />
      </label>
      {usual !== null && usual !== cents && (
        <button type="button" className="chip budget__usual" onClick={() => setAmount((usual / 100).toFixed(2))}>
          Usar lo habitual: {formatPEN(usual)}
        </button>
      )}
      <div className="actions">
        <button type="submit" className="btn btn--small btn--primary" disabled={!cents}>Guardar</button>
        <button type="button" className="btn btn--small" onClick={onDone}>Cancelar</button>
        {!!category.budgetCents && <button type="button" className="btn btn--small btn--danger" onClick={() => void save(null)}>Quitar límite</button>}
      </div>
    </form>
  )
}

function WithLimit({ row, onEdit }: { row: BudgetRow; onEdit: () => void }) {
  return (
    <div className="budget">
      <div className="budget__head">
        <p className="list__title">{row.category.name}</p>
        <button type="button" className="btn btn--small" onClick={onEdit} aria-label={`Cambiar límite de ${row.category.name}`}>Cambiar</button>
      </div>
      <BudgetBar usage={row} label={`Presupuesto de ${row.category.name}`} />
      <p className="budget__foot">
        <span><Money cents={row.spentCents} /> de <Money cents={row.budgetCents} /></span>
        <b className={`level--${row.level}`}>{leftText(row)}</b>
      </p>
    </div>
  )
}

export function Budgets() {
  const { today } = useApp()
  const movements = useRows<Movement>('movements')
  const cats = useRows<Category>('categories')
  const [editing, setEditing] = useState<string | null>(null)
  if (!movements || !cats) return <p className="loading">Cargando…</p>

  const month = periodOf(today(), 'month')
  const rows = budgetRows(movements, cats, month)
  const total = budgetTotal(rows)
  const free = sortCategories(cats.filter(c => c.kind === 'expense' && !c.budgetCents))
  const daysLeft = daysBetween(today(), periodRange(month).to)
  const form = (c: Category) => <LimitForm category={c} usual={usualMonthly(movements, c.id, month)} onDone={() => setEditing(null)} />

  return (
    <section>
      <h1>Presupuesto</h1>
      {total ? (
        <div className="card" aria-label="Presupuesto total">
          <h2>Total de {monthName(month.index)}</h2>
          <p className="budget__total"><Money cents={total.spentCents} /> <small>de <Money cents={total.budgetCents} /></small></p>
          <BudgetBar usage={total} label="Presupuesto total" />
          <p className="budget__foot">
            <b className={`level--${total.level}`}>{leftText(total)}</b>
            <span>{daysLeft === 0 ? 'Hoy termina el mes' : daysLeft === 1 ? 'Falta 1 día' : `Faltan ${daysLeft} días`}</span>
          </p>
        </div>
      ) : (
        <p className="budget__intro">Ponle un límite mensual a las categorías que quieras cuidar. Te avisamos al llegar al 80 % y si te pasas.</p>
      )}

      <div className="grid grid--2 grid--top">
        {rows.length > 0 && (
          <div className="card">
            <h2>Con límite</h2>
            <ul className="list" aria-label="Categorías con límite">
              {rows.map(r => <li key={r.category.id}>{editing === r.category.id ? form(r.category) : <WithLimit row={r} onEdit={() => setEditing(r.category.id)} />}</li>)}
            </ul>
          </div>
        )}

        {free.length > 0 && (
          <div className="card">
            <h2>Sin límite</h2>
            <ul className="list" aria-label="Categorías sin límite">
              {free.map(c => {
                const usual = usualMonthly(movements, c.id, month)
                return (
                  <li key={c.id}>
                    {editing === c.id ? form(c) : (
                      <>
                        <div className="list__main">
                          <p className="list__title">{c.name}</p>
                          {usual !== null && <p className="list__sub">Sueles gastar {formatPEN(usual)}</p>}
                        </div>
                        <button type="button" className="btn btn--small" onClick={() => setEditing(c.id)} aria-label={`Poner límite a ${c.name}`}>Poner límite</button>
                      </>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}
