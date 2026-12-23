import { useState, type FormEvent } from 'react'
import { shortDate } from '../../domain/dates'
import { debtBalance, debtProgressPct, debtStatus, totalDebt } from '../../domain/debts'
import { parseAmountToCents } from '../../domain/money'
import type { Debt, DebtPayment } from '../../domain/types'
import { useApp, useRows } from '../AppContext'
import { AccountField } from '../components/AccountField'
import { Money } from '../components/Money'
import { SaveButton } from '../components/SaveButton'
import { toast } from '../toast'
import { Icon } from '../components/Icon'
import { t } from '../../i18n'

type Direction = Debt['direction']

function NewDebtForm({ direction, onDone }: { direction: Direction; onDone: () => void }) {
  const { repo, today } = useApp()
  const [who, setWho] = useState('')
  const [amount, setAmount] = useState('')
  const [interest, setInterest] = useState('')
  const [due, setDue] = useState('')
  const [installments, setInstallments] = useState('')
  const cents = parseAmountToCents(amount)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!cents || !who.trim()) return
    await repo.put<Debt>('debts', {
      counterparty: who.trim(),
      direction,
      originalCents: cents,
      interestPct: interest ? Number(interest.replace(',', '.')) : null,
      startDate: today(),
      dueDate: due || null,
      installments: installments ? Number(installments) : null,
    })
    toast(t('Deuda guardada'))
    onDone()
  }

  return (
    <form className="card" onSubmit={submit} aria-label={t('Nueva deuda')}>
      <h2>{direction === 'i_owe' ? t('Nueva deuda (lo que debo)') : t('Nuevo préstamo (lo que me deben)')}</h2>
      <label className="field"><span>{t('¿A quién?')}</span><input className="input" value={who} onChange={e => setWho(e.target.value)} placeholder={t('Banco, tarjeta, persona…')} /></label>
      <label className="field"><span>{t('Monto total')}</span><input className="input" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></label>
      <div className="row">
        <label className="field grow"><span>{t('Interés % (opcional)')}</span><input className="input" inputMode="decimal" value={interest} onChange={e => setInterest(e.target.value)} /></label>
        <label className="field grow"><span>{t('N.º de cuotas (opcional)')}</span><input className="input" inputMode="numeric" value={installments} onChange={e => setInstallments(e.target.value)} /></label>
      </div>
      <label className="field"><span>{t('Fecha límite (opcional)')}</span><input className="input" type="date" value={due} onChange={e => setDue(e.target.value)} /></label>
      <div className="actions">
        <SaveButton missing={!who.trim() ? t('Falta el nombre de la persona o del banco.') : cents ? '' : t('Falta el monto. Escribe solo números, por ejemplo 25.50.')}>{t('Guardar deuda')}</SaveButton>
        <button type="button" className="btn" onClick={onDone}>{t('Cancelar')}</button>
      </div>
    </form>
  )
}

function DebtCard({ d, pays }: { d: Debt; pays: DebtPayment[] }) {
  const { repo, today } = useApp()
  const [paying, setPaying] = useState(false)
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(today())
  const [accountId, setAccountId] = useState<string>()
  const [showPays, setShowPays] = useState(false)
  const status = debtStatus(d, pays, today())
  const pct = debtProgressPct(d, pays)
  const mine = pays.filter(p => p.debtId === d.id).sort((a, b) => b.date.localeCompare(a.date))
  const cents = parseAmountToCents(amount)

  async function pay(e: FormEvent) {
    e.preventDefault()
    if (!cents) return
    await repo.addDebtPayment(d.id, cents, date, accountId)
    toast(t('Abono guardado'))
    setPaying(false)
    setAmount('')
  }

  return (
    <article className="card" aria-label={d.counterparty}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>{d.counterparty}</h2>
        {status === 'vencida' && <span className="badge badge--danger">{t('Vencida')}</span>}
        {status === 'pagada' && <span className="badge badge--ok">{t('Pagada')}</span>}
      </div>
      <p className="muted" style={{ margin: '0.2rem 0 0.6rem' }}>
        {t('Total')}{' '}<Money cents={d.originalCents} />
        {d.interestPct !== null && t(' · {a} % interés', { a: d.interestPct })}
        {d.installments !== null && t(' · {a} cuotas', { a: d.installments })}
        {d.dueDate && t(' · vence {a}', { a: shortDate(d.dueDate) })}
      </p>
      <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${pct}%` }} /></div>
      <div className="row" style={{ justifyContent: 'space-between', margin: '0.4rem 0 0.8rem' }}>
        <span>{t('{a} % pagado', { a: pct })}</span>
        <b className="num">{t('Falta')}{' '}<Money cents={debtBalance(d, pays)} /></b>
      </div>

      {paying ? (
        <form onSubmit={pay}>
          <div className="row">
            <label className="field grow"><span>{t('Monto del abono')}</span><input className="input" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} autoFocus /></label>
            <label className="field grow"><span>{t('Fecha')}</span><input className="input" type="date" value={date} onChange={e => setDate(e.target.value || date)} /></label>
          </div>
          <AccountField label={d.direction === 'i_owe' ? t('Pagaste con') : t('Entró a')} value={accountId} onChange={setAccountId} />
          <div className="actions">
            <SaveButton missing={cents ? '' : t('Falta el monto. Escribe solo números, por ejemplo 25.50.')}>{t('Guardar abono')}</SaveButton>
            <button type="button" className="btn" onClick={() => setPaying(false)}>{t('Cancelar')}</button>
          </div>
        </form>
      ) : (
        <div className="actions">
          {status !== 'pagada' && (
            <button type="button" className="btn btn--primary" onClick={() => setPaying(true)}>
              {d.direction === 'i_owe' ? t('Registrar abono') : t('Registrar cobro')}
            </button>
          )}
          {mine.length > 0 && (
            <button type="button" className="btn" onClick={() => setShowPays(s => !s)}>{showPays ? t('Ocultar abonos ({n})', { n: mine.length }) : t('Ver abonos ({n})', { n: mine.length })}</button>
          )}
          <button type="button" className="btn btn--danger" onClick={() => void repo.softDelete('debts', d.id).then(() => toast(t('Eliminaste {a}', { a: d.counterparty }), () => void repo.restore('debts', d.id)))}>{t('Eliminar')}</button>
        </div>
      )}
      {showPays && (
        <ul className="list">
          {mine.map(p => (
            <li key={p.id}><span className="list__main">{shortDate(p.date)}</span><span className="list__amount"><Money cents={p.amountCents} /></span></li>
          ))}
        </ul>
      )}
    </article>
  )
}

export function Debts() {
  const debts = useRows<Debt>('debts')
  const pays = useRows<DebtPayment>('debtPayments')
  const [direction, setDirection] = useState<Direction>('i_owe')
  const [creating, setCreating] = useState(false)
  if (!debts || !pays) return <p className="loading">{t('Cargando…')}</p>

  const totals = totalDebt(debts, pays)
  const shown = debts
    .filter(d => d.direction === direction)
    .sort((a, b) => debtBalance(b, pays) - debtBalance(a, pays))

  return (
    <section>
      <h1>{t('Deudas')}</h1>
      <p className="lead">{t('Anota lo que debes o te deben. Con cada abono la app baja lo que falta.')}</p>
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={direction === 'i_owe'} onClick={() => setDirection('i_owe')}>{t('Debo ·')}{' '}<Money cents={totals.iOweCents} /></button>
        <button type="button" role="tab" aria-selected={direction === 'owed_to_me'} onClick={() => setDirection('owed_to_me')}>{t('Me deben ·')}{' '}<Money cents={totals.owedToMeCents} /></button>
      </div>
      {creating ? (
        <NewDebtForm direction={direction} onDone={() => setCreating(false)} />
      ) : (
        <button type="button" className="btn btn--primary btn--block" style={{ marginBottom: '1rem' }} onClick={() => setCreating(true)}><Icon name="plus" size={20} />{' '}{t('Nueva deuda')}</button>
      )}
      {shown.length === 0 && !creating && <p className="empty">{direction === 'i_owe' ? t('No tienes deudas registradas. 🎉') : t('Nadie te debe dinero.')}</p>}
      <div className="grid grid--2 grid--top">
        {shown.map(d => <DebtCard key={d.id} d={d} pays={pays} />)}
      </div>
    </section>
  )
}
