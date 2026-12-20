import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { isOverdue } from '../../domain/bills'
import { balanceTotals } from '../../domain/accounts'
import { goalAdvice } from '../../domain/goals'
import { budgetRows, leftText } from '../../domain/budget'
import { daysBetween, monthName, periodLabel, periodOf } from '../../domain/dates'
import type { Bill } from '../../domain/types'
import { useApp } from '../AppContext'
import { BudgetBar } from '../components/BudgetBar'
import { GoalBar } from '../components/GoalBar'
import { Icon } from '../components/Icon'
import { Money } from '../components/Money'
import { PieChart } from '../components/PieChart'
import { SpendableCard } from '../components/SpendableCard'
import { useAccounts } from '../hooks/useAccounts'
import { useFinance } from '../hooks/useFinance'
import { useSpendable } from '../hooks/useSpendable'

/** Saludo según la hora de Lima. */
function greeting(now = new Date()): string {
  const h = Number(new Intl.DateTimeFormat('es-PE', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Lima' }).format(now))
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'
}

function whenDue(bill: Bill, today: string): string {
  const n = daysBetween(today, bill.dueDate)
  if (n < 0) return n === -1 ? 'Venció ayer' : `Venció hace ${-n} días`
  if (n === 0) return 'Vence hoy'
  if (n === 1) return 'Vence mañana'
  return `Vence en ${n} días`
}

function DueChip({ bill, today }: { bill: Bill; today: string }) {
  const [, m, d] = bill.dueDate.split('-').map(Number)
  const late = isOverdue(bill, today)
  const soon = !late && daysBetween(today, bill.dueDate) <= 3
  return (
    <span className={`due${late ? ' due--late' : soon ? ' due--soon' : ''}`} aria-hidden="true">
      <b>{d}</b>
      <small>{monthName(m).slice(0, 3)}</small>
    </span>
  )
}

export function Dashboard() {
  const { today } = useApp()
  const navigate = useNavigate()
  const [phrase, setPhrase] = useState('')
  const period = periodOf(today(), 'month')
  const f = useFinance(period)
  const accounts = useAccounts()
  const plan = useSpendable(f, accounts)
  if (!f || !accounts || !plan) return <p className="loading">Cargando…</p>

  const money = balanceTotals(accounts.rows)
  const budgets = budgetRows(f.movements, f.cats, period)

  function record(e: FormEvent) {
    e.preventDefault()
    navigate('/rapido', { state: { text: phrase.trim() } })
  }

  return (
    <section>
      <header className="hero">
        <h1 className="hero__hello">{greeting()}</h1>
        <p className="hero__month">Resumen de {periodLabel(period)}</p>
        <div aria-label="Saldo del mes">
          <p className="hero__label">Te queda este mes</p>
          <p className="hero__balance"><Money cents={f.summary.balanceCents} /></p>
        </div>
        <div className="hero__pair">
          <div className="hero__stat hero__stat--in" aria-label="Ingresos">
            <Icon name="arrowDown" size={20} />
            <p><small>Ingresos</small><b><Money cents={f.summary.incomeCents} /></b></p>
          </div>
          <div className="hero__stat hero__stat--out" aria-label="Gastos">
            <Icon name="arrowUp" size={20} />
            <p><small>Gastos</small><b><Money cents={f.summary.expenseCents} /></b></p>
          </div>
        </div>
      </header>

      <form className="dock" onSubmit={record} role="search" aria-label="Registrar gasto">
        <label htmlFor="dock" className="sr-only">¿Qué gastaste o recibiste?</label>
        <input id="dock" value={phrase} onChange={e => setPhrase(e.target.value)} placeholder="Escribe: 50 soles en comida" autoComplete="off" enterKeyHint="go" />
        <button type="submit" aria-label="Registrar">
          <Icon name={phrase.trim() ? 'send' : 'plus'} size={20} />
        </button>
      </form>

      <div className={`home${plan.spend ? ' home--spend' : ''}`}>
        <div className={plan.spend ? 'grid grid--2' : 'home__row'}>
          {plan.spend && <SpendableCard {...plan.spend} />}
          <div className="card" aria-label="Dónde está tu dinero">
            <div className="card__head">
              <h2>¿Dónde está tu dinero?</h2>
              <Link to="/cuentas">{accounts.configured ? 'Ver cuentas' : 'Empezar'}</Link>
            </div>
            {accounts.configured ? (
              <ul className="list accounts">
                {accounts.rows.map(({ account, cents }) => (
                  <li key={account.id}>
                    <span className="list__main">{account.name}</span>
                    <span className={`list__amount${cents < 0 ? ' neg' : ''}`}>{account.type === 'card' && cents < 0 ? <>Debes <Money cents={-cents} /></> : <Money cents={cents} />}</span>
                  </li>
                ))}
                {accounts.rows.length > 1 && <li className="accounts__sum"><span className="list__main">Tienes en total</span><span className="list__amount"><Money cents={money.haveCents} /></span></li>}
              </ul>
            ) : (
              <p className="list__sub">Dinos cuánto tienes en efectivo, banco y Yape, y la app lleva el saldo de cada uno.</p>
            )}
          </div>
        </div>

        <div className="grid grid--2">
          <div className="card">
            <div className="card__head">
              <h2>Próximos pagos</h2>
              <Link to="/pagos">Ver todos</Link>
            </div>
            {f.upcoming.length === 0 ? (
              <p className="empty">No hay pagos en los próximos 30 días.</p>
            ) : (
              <ul className="list" aria-label="Próximos pagos">
                {f.upcoming.slice(0, 5).map(b => (
                  <li key={b.id} className={isOverdue(b, today()) ? 'overdue' : ''}>
                    <DueChip bill={b} today={today()} />
                    <div className="list__main">
                      <p className="list__title">{b.concept}</p>
                      <p className="list__sub">{whenDue(b, today())}</p>
                    </div>
                    <span className="list__amount"><Money cents={b.amountCents} /></span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card">
            <div className="card__head">
              <h2>¿En qué se fue el dinero?</h2>
              <Link to="/estadisticas">Detalle</Link>
            </div>
            {f.rows.length === 0 ? (
              <p className="empty">{f.sentences[0]}</p>
            ) : (
              <div className="row" style={{ alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                <PieChart rows={f.rows} size={140} />
                <ul className="list grow">
                  {f.rows.slice(0, 4).map(r => (
                    <li key={r.categoryId} className="top-cat">
                      <span className="dot" style={{ background: r.color }} />
                      <span className="list__main">{r.name}</span>
                      <b className="num">{String(r.pct).replace('.', ',')} %</b>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid--2">
          <div className="card" aria-label="Presupuesto del mes">
            <div className="card__head">
              <h2>Presupuesto del mes</h2>
              <Link to="/presupuesto">{budgets.length ? 'Ver todo' : 'Crear'}</Link>
            </div>
            {budgets.length === 0 ? (
              <p className="list__sub">Ponle un límite a tus gastos y te avisamos antes de pasarte.</p>
            ) : (
              <ul className="list">
                {budgets.slice(0, 3).map(r => (
                  <li key={r.category.id}>
                    <div className="budget">
                      <p className="budget__foot budget__foot--top">
                        <span className="list__title">{r.category.name}</span>
                        <b className={`level--${r.level}`}>{leftText(r)}</b>
                      </p>
                      <BudgetBar usage={r} label={`Presupuesto de ${r.category.name}`} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card" aria-label="Metas de ahorro">
            <div className="card__head">
              <h2>Metas de ahorro</h2>
              <Link to="/metas">{plan.goals.length ? 'Ver metas' : 'Crear'}</Link>
            </div>
            {plan.goals.length === 0 ? (
              <p className="list__sub">Ahorra para algo y te decimos cuánto separar cada mes.</p>
            ) : (
              <ul className="list">
                {plan.goals.slice(0, 3).map(r => (
                  <li key={r.goal.id}>
                    <div className="budget">
                      <p className="budget__foot budget__foot--top">
                        <span className="list__title">{r.goal.name}</span>
                        <b>{r.pct} %</b>
                      </p>
                      <GoalBar status={r} />
                      <p className="list__sub">{goalAdvice(r)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="card home__debt" aria-label="Deuda total">
          <div className="card__head">
            <h2>Deuda pendiente</h2>
            <Link to="/deudas">Ver deudas</Link>
          </div>
          <p className="kpi__value"><Money cents={f.debt.iOweCents} /></p>
          {f.debt.owedToMeCents > 0 && <p className="list__sub">Te deben <Money cents={f.debt.owedToMeCents} /></p>}
        </div>

        {f.rows.length > 0 && (
          <div className="card home__notes">
            <h2>Para tener en cuenta</h2>
            <ul className="notes">
              {f.sentences.map(s => (
                <li key={s}><Icon name="check" size={18} />{s}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}
