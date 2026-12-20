import { useState, type FormEvent } from 'react'
import { parseBalance } from '../../domain/accounts'
import { monthName, periodOf } from '../../domain/dates'
import { goalAdvice, goalsTotal, type GoalStatus } from '../../domain/goals'
import { formatPEN, parseAmountToCents } from '../../domain/money'
import type { Goal, GoalDeposit } from '../../domain/types'
import { useApp } from '../AppContext'
import { GoalBar } from '../components/GoalBar'
import { Icon } from '../components/Icon'
import { Money } from '../components/Money'
import { useAccounts } from '../hooks/useAccounts'
import { useFinance } from '../hooks/useFinance'
import { useSpendable } from '../hooks/useSpendable'

const asText = (cents: number) => (cents / 100).toFixed(2)

function longDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} de ${monthName(m)} de ${y}`
}

/** "19 dic 2026": cabe junto al monto y al botón en el celular. */
function shortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${monthName(m).slice(0, 3)} ${y}`
}

/** Crear o editar. Al editar no se toca lo separado: para eso están Separar y Sacar. */
function GoalForm({ goal, onDone }: { goal?: Goal; onDone: () => void }) {
  const { repo, today } = useApp()
  const [name, setName] = useState(goal?.name ?? '')
  const [target, setTarget] = useState(goal ? asText(goal.targetCents) : '')
  const [initial, setInitial] = useState('')
  const [due, setDue] = useState(goal?.dueDate ?? '')
  const targetCents = parseAmountToCents(target)
  const initialCents = goal ? goal.initialCents : initial.trim() ? parseBalance(initial) : 0
  const ready = !!name.trim() && !!targetCents && initialCents !== null

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || !targetCents || initialCents === null) return
    await repo.put<Goal>('goals', { ...goal, name: name.trim(), targetCents, initialCents, dueDate: due || null })
    onDone()
  }

  return (
    <form className="card" onSubmit={submit} aria-label={goal ? `Editar ${goal.name}` : 'Nueva meta'}>
      <h2>{goal ? 'Editar meta' : 'Nueva meta'}</h2>
      <label className="field"><span>¿Para qué ahorras?</span><input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="Ej: Universidad" autoComplete="off" autoFocus /></label>
      <label className="field"><span>¿Cuánto necesitas?</span><input className="input" inputMode="decimal" value={target} onChange={e => setTarget(e.target.value)} placeholder="Ej: 3000" autoComplete="off" /></label>
      <label className="field"><span>¿Para cuándo? (opcional)</span><input className="input" type="date" min={goal ? undefined : today()} value={due} onChange={e => setDue(e.target.value)} /></label>
      {!goal && <label className="field"><span>¿Cuánto ya tienes guardado? (opcional)</span><input className="input" inputMode="decimal" value={initial} onChange={e => setInitial(e.target.value)} placeholder="0.00" autoComplete="off" /></label>}
      <div className="actions">
        <button type="submit" className="btn btn--primary" disabled={!ready}>Guardar meta</button>
        <button type="button" className="btn" onClick={onDone}>Cancelar</button>
      </div>
    </form>
  )
}

/** Separar dinero para la meta o sacarlo. `freeCents` es lo que se puede gastar hoy, si se sabe. */
function AmountForm({ row, kind, freeCents, onDone }: { row: GoalStatus; kind: 'in' | 'out'; freeCents: number | null; onDone: (msg?: string) => void }) {
  const { repo, today } = useApp()
  const [amount, setAmount] = useState('')
  const cents = parseAmountToCents(amount)
  const { goal, savedCents, dueNowCents } = row
  const tooMuch = kind === 'out' && !!cents && cents > savedCents

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!cents || tooMuch) return
    await repo.put<GoalDeposit>('goalDeposits', { goalId: goal.id, amountCents: kind === 'in' ? cents : -cents, date: today() })
    onDone(kind === 'in' ? `Separaste ${formatPEN(cents)} para ${goal.name}.` : `Sacaste ${formatPEN(cents)} de ${goal.name}.`)
  }

  return (
    <form onSubmit={submit} className="goal__form" aria-label={`${kind === 'in' ? 'Separar para' : 'Sacar de'} ${goal.name}`}>
      <label className="field">
        <span>{kind === 'in' ? '¿Cuánto separas?' : '¿Cuánto sacas?'}</span>
        <input className="input" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" autoComplete="off" autoFocus />
      </label>
      {kind === 'in' && dueNowCents > 0 && dueNowCents !== cents && (
        <button type="button" className="chip budget__usual" onClick={() => setAmount(asText(dueNowCents))}>Lo de este mes: {formatPEN(dueNowCents)}</button>
      )}
      {kind === 'in' && freeCents !== null && (
        cents && cents > freeCents
          ? <p className="level--near accounts__hint">Es más de lo que puedes gastar hoy (<Money cents={Math.max(0, freeCents)} />).</p>
          : <p className="list__sub accounts__hint">Hoy puedes gastar <Money cents={Math.max(0, freeCents)} />{!!cents && <>; te quedarían <Money cents={freeCents - cents} /></>}.</p>
      )}
      {tooMuch && <p className="neg accounts__hint" role="alert">Solo tienes {formatPEN(savedCents)} en esta meta.</p>}
      <div className="actions">
        <button type="submit" className="btn btn--primary" disabled={!cents || tooMuch}>{kind === 'in' ? 'Separar' : 'Sacar'}</button>
        <button type="button" className="btn" onClick={() => onDone()}>Cancelar</button>
      </div>
    </form>
  )
}

function History({ goal, deposits }: { goal: Goal; deposits: GoalDeposit[] }) {
  const { repo } = useApp()
  return (
    <ul className="list" aria-label={`Aportes de ${goal.name}`}>
      {deposits.map(d => (
        <li key={d.id}>
          <div className="list__main">
            <p className="list__title">{d.amountCents > 0 ? 'Separaste' : 'Sacaste'}</p>
            <p className="list__sub">{shortDate(d.date)}</p>
          </div>
          <span className="list__amount"><Money cents={Math.abs(d.amountCents)} /></span>
          <button type="button" className="btn btn--small" onClick={() => void repo.softDelete('goalDeposits', d.id)} aria-label={`Deshacer ${formatPEN(Math.abs(d.amountCents))} del ${longDate(d.date)}`}>Deshacer</button>
        </li>
      ))}
    </ul>
  )
}

function GoalCard({ row, deposits, freeCents, onMessage }: { row: GoalStatus; deposits: GoalDeposit[]; freeCents: number | null; onMessage: (msg: string) => void }) {
  const { repo } = useApp()
  const [mode, setMode] = useState<'view' | 'in' | 'out' | 'edit' | 'end'>('view')
  const [history, setHistory] = useState(false)
  const { goal, savedCents, pct, state } = row
  const mine = deposits.filter(d => d.goalId === goal.id).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
  const open = (m: typeof mode) => {
    onMessage('')
    setMode(m)
  }
  const close = (msg?: string) => {
    if (msg) onMessage(msg)
    setMode('view')
  }

  if (mode === 'edit') return <GoalForm goal={goal} onDone={() => close()} />
  return (
    <article className="card" aria-label={goal.name}>
      <div className="card__head">
        <h2>{goal.name}</h2>
        {state === 'done' && <span className="badge badge--ok">Cumplida</span>}
        {state === 'late' && <span className="badge badge--danger">Fecha pasada</span>}
      </div>
      <p className="budget__total"><Money cents={savedCents} /> <small>de <Money cents={goal.targetCents} /></small></p>
      <GoalBar status={row} />
      <p className="budget__foot goal__foot">
        <span>{pct} %</span>
        {goal.dueDate && <span>Para el {longDate(goal.dueDate)}</span>}
      </p>
      <p className="goal__advice">{goalAdvice(row)}</p>

      {(mode === 'in' || mode === 'out') && <AmountForm row={row} kind={mode} freeCents={freeCents} onDone={close} />}
      {mode === 'end' && (
        <div>
          <p>¿Terminar {goal.name}? {savedCents > 0 && <>Los <Money cents={savedCents} /> vuelven a contar en “Puedes gastar”. Si ya los usaste, anota el gasto en Registrar.</>}</p>
          <div className="actions">
            <button type="button" className="btn btn--danger" onClick={() => void repo.softDelete('goals', goal.id)}>Sí, terminar</button>
            <button type="button" className="btn" onClick={() => close()}>No</button>
          </div>
        </div>
      )}
      {mode === 'view' && (
        <div className="actions">
          {state !== 'done' && <button type="button" className="btn btn--small btn--primary" onClick={() => open('in')} aria-label={`Separar dinero para ${goal.name}`}>Separar dinero</button>}
          {savedCents > 0 && <button type="button" className="btn btn--small" onClick={() => open('out')} aria-label={`Sacar dinero de ${goal.name}`}>Sacar</button>}
          <button type="button" className="btn btn--small" onClick={() => open('edit')} aria-label={`Editar ${goal.name}`}>Editar</button>
          <button type="button" className="btn btn--small" onClick={() => open('end')} aria-label={`Terminar ${goal.name}`}>Terminar</button>
          {mine.length > 0 && <button type="button" className="btn btn--small" aria-expanded={history} onClick={() => setHistory(h => !h)}>{history ? 'Ocultar' : 'Ver'} aportes ({mine.length})</button>}
        </div>
      )}
      {history && mine.length > 0 && <History goal={goal} deposits={mine} />}
    </article>
  )
}

export function Goals() {
  const { today } = useApp()
  const data = useSpendable(useFinance(periodOf(today(), 'month')), useAccounts())
  const [creating, setCreating] = useState(false)
  const [done, setDone] = useState('')
  if (!data) return <p className="loading">Cargando…</p>

  const { goals, deposits, spend } = data
  return (
    <section>
      <h1>Metas</h1>
      {goals.length > 0 ? (
        <div className="card" aria-label="Total separado">
          <h2>Separado para tus metas</h2>
          <p className="budget__total"><Money cents={goalsTotal(goals)} /></p>
          <p className="list__sub">Ese dinero sigue en tus cuentas, pero ya no cuenta en “Puedes gastar”.</p>
        </div>
      ) : (
        <p className="budget__intro">Ponle nombre y monto a lo que quieres lograr. La app te dice cuánto separar cada mes y aparta ese dinero de lo que puedes gastar. Finance no mueve dinero: sigue en tus cuentas.</p>
      )}

      {done && <p className="done accounts__done" role="status"><Icon name="check" />{done}</p>}
      {creating ? (
        <GoalForm onDone={() => setCreating(false)} />
      ) : (
        <button type="button" className="btn btn--primary btn--block goal__new" onClick={() => { setDone(''); setCreating(true) }}><Icon name="plus" size={20} /> Nueva meta</button>
      )}
      <div className="grid grid--2 grid--top">
        {goals.map(r => <GoalCard key={r.goal.id} row={r} deposits={deposits} freeCents={spend ? spend.data.freeCents : null} onMessage={setDone} />)}
      </div>
    </section>
  )
}
