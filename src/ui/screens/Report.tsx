import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { budgetRows } from '../../domain/budget'
import { daysBetween, periodLabel, periodOf, periodRange, type Period } from '../../domain/dates'
import { debtBalance, debtProgressPct } from '../../domain/debts'
import { formatPEN } from '../../domain/money'
import { debtAsOf, indicators, previousIndicators, reportColumns, reportRows, type Indicators, type ReportRow } from '../../domain/report'
import { periodSummary } from '../../domain/stats'
import { useApp } from '../AppContext'
import { Icon, Mark, type IconName } from '../components/Icon'
import { BalanceChart, Donut, TrendChart } from '../components/ReportCharts'
import { ReportPlan } from '../components/ReportPlan'
import { useAccounts } from '../hooks/useAccounts'
import { useFinance } from '../hooks/useFinance'
import { useSpendable } from '../hooks/useSpendable'
import { printPage } from '../printPage'
import { pct, t as tr, tk } from '../../i18n'
import '../styles/print.css'

/** Topes para que todo quepa siempre en una sola hoja A4. */
export const REPORT_LIMITS = { expenses: 6, incomes: 3, debts: 3, bills: 4 }
/** 210 mm a 96 ppp. */
const SHEET_PX = 794

/** "2026-12" → mes, "2026-T4" → trimestre, "2026" → año. */
export function parsePeriodParam(s: string | null): Period | null {
  if (!s) return null
  let m = s.match(/^(\d{4})-(\d{2})$/)
  if (m && +m[2] >= 1 && +m[2] <= 12) return { kind: 'month', year: +m[1], index: +m[2] }
  m = s.match(/^(\d{4})-T([1-4])$/)
  if (m) return { kind: 'quarter', year: +m[1], index: +m[2] }
  m = s.match(/^(\d{4})$/)
  if (m) return { kind: 'year', year: +m[1], index: 1 }
  return null
}

function toParam(p: Period): string {
  if (p.kind === 'month') return `${p.year}-${String(p.index).padStart(2, '0')}`
  if (p.kind === 'quarter') return `${p.year}-T${p.index}`
  return `${p.year}`
}

const COLUMN_NAMES: Record<Period['kind'], [prev: string, cur: string]> = {
  month: [tk('Mes anterior'), tk('Este mes')],
  quarter: [tk('Trim. anterior'), tk('Este trim.')],
  year: [tk('Año anterior'), tk('Este año')],
}

const amount = (cents: number) => (cents === 0 ? '—' : formatPEN(cents))
const percent = (n: number | null) => (n === null ? '—' : pct(n))

/** Reduce la hoja para que entre completa en la pantalla (al imprimir vuelve a su tamaño real). */
function useFit() {
  const ref = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState(1)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setFit(Math.min(1, el.clientWidth / SHEET_PX)))
    ro.observe(el)
    return () => ro.disconnect()
  })
  return { ref, fit }
}

function Ribbon({ icon, children, aside }: { icon: IconName; children: ReactNode; aside?: string }) {
  return (
    <div className="rp-ribbon">
      <span className="rp-ribbon__icon"><Icon name={icon} size={17} /></span>
      <h2>{children}</h2>
      {aside && <p>{aside}</p>}
    </div>
  )
}

/** El total va en la fila del título: se lee primero y ahorra dos filas. */
function Group({ title, rows, width, last }: { title: string; rows: ReportRow[]; width: number; last: (c: number[]) => ReactNode }) {
  const sums = Array.from({ length: width }, (_, i) => rows.reduce((a, r) => a + r.cents[i], 0))
  return (
    <>
      <tr className="rp-group rp-total"><th scope="row">{title}</th>{sums.map((c, i) => <td key={i}>{formatPEN(c)}</td>)}<td>{last(sums)}</td></tr>
      {rows.map(r => (
        <tr className="rp-item" key={r.id}><td>{r.name}</td>{r.cents.map((c, i) => <td key={i}>{amount(c)}</td>)}<td>{last(r.cents)}</td></tr>
      ))}
    </>
  )
}

function Cover() {
  return (
    <svg width="74" height="44" viewBox="0 0 104 62" fill="none" aria-hidden="true">
      <rect x="1" y="11" width="36" height="46" rx="2" fill="#dfe8f8" />
      <path d="M7 19h14M7 24h20M7 29h17" stroke="#7b94c2" strokeWidth="2" />
      <path d="M9 51V42M15 51V37M21 51V44M27 51V34" stroke="#2d6cdf" strokeWidth="3.5" />
      <rect x="31" y="3" width="44" height="55" rx="2" fill="#fff" />
      <path d="m37 22 9-7 8 5 14-11" stroke="#2d6cdf" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="46" cy="41" r="8" stroke="#0b2552" strokeWidth="5" /><path d="M46 33a8 8 0 0 1 8 8" stroke="#86a8e0" strokeWidth="5" />
      <path d="M60 36h10M60 41h10M60 46h7" stroke="#b4c2da" strokeWidth="2" />
      <circle cx="84" cy="41" r="11" fill="#86a8e0" fillOpacity=".3" stroke="#fff" strokeWidth="3" /><path d="m92 49 9 9" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    </svg>
  )
}

export function Report() {
  const { today } = useApp()
  const [params, setParams] = useSearchParams()
  const period = parsePeriodParam(params.get('periodo')) ?? periodOf(today(), 'month')
  const f = useFinance(period, { maxRows: REPORT_LIMITS.expenses })
  const accounts = useAccounts()
  const plan = useSpendable(f, accounts)
  const { ref, fit } = useFit()
  const [zoomed, setZoomed] = useState(false)
  if (!f || !accounts || !plan) return <p className="loading">{tr('Cargando…')}</p>

  const t = today()
  const set = (p: Period) => setParams({ periodo: toParam(p) })
  const monthly = period.kind === 'month'
  const [prevName, curName] = COLUMN_NAMES[period.kind].map(n => tr(n))

  const cols = reportColumns(period)
  const incomes = reportRows(f.movements, f.cats, cols, 'income', REPORT_LIMITS.incomes)
  const expenses = reportRows(f.movements, f.cats, cols, 'expense', REPORT_LIMITS.expenses)
  const balances = cols.map(c => periodSummary(f.movements, c.period).balanceCents)
  const debtEnd = cols.map(c => {
    const r = periodRange(c.period)
    return r.from > t ? null : debtAsOf(f.debts, f.pays, r.to < t ? r.to : t)
  })
  // Última columna: cambio frente al mes anterior, o el total en trimestre y año.
  const last = (c: number[]) => {
    if (!monthly) return formatPEN(c.reduce((a, b) => a + b, 0))
    const [a, b] = c.slice(-2)
    if (a <= 0) return '—'
    const change = Math.round(((b - a) / a) * 100)
    return `${change > 0 ? '+' : change < 0 ? '−' : ''}${pct(Math.abs(change))}`
  }

  const cur = indicators(f.movements, f.debts, f.pays, period, t)
  const prev = previousIndicators(f.movements, f.debts, f.pays, period, t)
  const max = Math.max(cur.incomeCents, cur.expenseCents, prev.incomeCents, prev.expenseCents)
  const ratios: [string, (i: Indicators) => string][] = [
    [tr('Gasto sobre ingresos'), i => percent(i.spentPct)],
    [tr('Saldo sobre ingresos'), i => percent(i.savedPct)],
    [tr('Gasto por día'), i => formatPEN(i.perDayCents)],
    [tr('Saldo'), i => formatPEN(i.balanceCents)],
    [tr('Deuda pendiente'), i => formatPEN(i.debtCents)],
  ]

  const openDebts = f.debts.filter(d => d.direction === 'i_owe' && debtBalance(d, f.pays) > 0).sort((a, b) => debtBalance(b, f.pays) - debtBalance(a, f.pays))
  const shownDebts = openDebts.slice(0, REPORT_LIMITS.debts)
  // Composición de la deuda al cierre del periodo, para que cuadre con la tabla.
  const end = periodRange(period).to
  const owed = f.debts
    .map(d => ({ name: d.counterparty, cents: debtAsOf([d], f.pays, end < t ? end : t) }))
    .filter(d => d.cents > 0)
    .sort((a, b) => b.cents - a.cents)
  const restCents = owed.slice(REPORT_LIMITS.debts).reduce((a, d) => a + d.cents, 0)
  const debtSlices = [...owed.slice(0, REPORT_LIMITS.debts), ...(restCents ? [{ name: tr('Otras'), cents: restCents }] : [])]
  const incomeSlices = reportRows(f.movements, f.cats, [{ label: '', period }], 'income', 5).map(r => ({ name: r.name, cents: r.cents[0] }))
  // El presupuesto es mensual: en trimestre y año se muestra el último mes del periodo que ya empezó.
  const budgetMonth = periodOf(end < t ? end : t, 'month')
  const bills = f.upcoming.slice(0, REPORT_LIMITS.bills)
  const trend = f.monthly.map(m => {
    const { incomeCents, expenseCents } = periodSummary(f.movements, m.period)
    return { period: m.period, incomeCents, expenseCents }
  })

  return (
    <section>
      <h1 className="no-print">{tr('Reporte')}</h1>
      <div className="report-tools no-print">
        <label className="field">
          <span>{tr('Tipo de reporte')}</span>
          <select className="input" value={period.kind} onChange={e => set(periodOf(t, e.target.value as Period['kind']))}>
            <option value="month">{tr('Mensual')}</option>
            <option value="quarter">{tr('Trimestral')}</option>
            <option value="year">{tr('Anual')}</option>
          </select>
        </label>
        {period.kind === 'month' && (
          <label className="field">
            <span>{tr('Mes')}</span>
            <input className="input" type="month" value={toParam(period)} max={t.slice(0, 7)} onChange={e => { const p = parsePeriodParam(e.target.value); if (p) set(p) }} />
          </label>
        )}
        {period.kind !== 'month' && (
          <label className="field">
            <span>{tr('Año')}</span>
            <input className="input" type="number" value={period.year} onChange={e => set({ ...period, year: Number(e.target.value) || period.year })} />
          </label>
        )}
        {period.kind === 'quarter' && (
          <label className="field">
            <span>{tr('Trimestre')}</span>
            <select className="input" value={period.index} onChange={e => set({ ...period, index: Number(e.target.value) })}>
              {[1, 2, 3, 4].map(i => <option key={i} value={i}>{i}</option>)}
            </select>
          </label>
        )}
        <button type="button" className="btn btn--primary" onClick={() => printPage(tr('Finance {a}', { a: toParam(period) }))}><Icon name="print" size={20} />{' '}{tr('Imprimir o guardar PDF')}</button>
        {fit < 1 && <button type="button" className="btn" aria-pressed={zoomed} onClick={() => setZoomed(z => !z)}>{zoomed ? tr('Ver hoja completa') : tr('Ampliar')}</button>}
      </div>

      <div className="sheet-wrap" ref={ref}>
        <article className="sheet" style={{ zoom: zoomed ? 1 : fit }}>
          <header className="rp-head">
            <div className="rp-head__text">
              <p className="rp-brand"><Mark size={20} />{' '}{tr('Finance')}</p>
              <h2>{tr('Finanzas de la casa')}</h2>
              <p>{f.sentences.join(' ')}</p>
            </div>
            <div className="rp-head__cover">
              <Cover />
              <div><b>{periodLabel(period)}</b><span>{tr('Emitido el')}{' '}{t.split('-').reverse().join('/')}</span></div>
            </div>
          </header>

          <section>
            <Ribbon icon="list">{tr('Balance')}</Ribbon>
            <table className="rp-table" aria-label={tr('Balance')}>
              <thead><tr><th scope="col">{tr('Concepto')}</th>{cols.map(c => <th scope="col" key={c.label}>{c.label}</th>)}<th scope="col">{monthly ? tr('Cambio') : tr('Total')}</th></tr></thead>
              <tbody>
                <Group title={tr('Ingresos')} rows={incomes} width={cols.length} last={last} />
                <Group title={tr('Gastos')} rows={expenses} width={cols.length} last={last} />
                <tr className="rp-result"><th scope="row">{tr('Saldo')}</th>{balances.map((c, i) => <td key={i} className={c < 0 ? 'neg' : undefined}>{formatPEN(c)}</td>)}<td>{monthly ? '' : formatPEN(balances.reduce((a, b) => a + b, 0))}</td></tr>
                <tr className="rp-total"><th scope="row">{tr('Deuda pendiente al cierre')}</th>{debtEnd.map((c, i) => <td key={i}>{c === null ? '—' : formatPEN(c)}</td>)}<td /></tr>
              </tbody>
            </table>
          </section>

          <section>
            <Ribbon icon="chart" aside={periodLabel(period)}>{tr('Análisis')}</Ribbon>
            <div className="rp-panel rp-cols rp-cols--analysis">
              <div><h3>{prevName} (S/)</h3><BalanceChart {...prev} maxCents={max} /></div>
              <div><h3>{curName} (S/)</h3><BalanceChart {...cur} maxCents={max} /></div>
              <div>
                <h3>{tr('Indicadores importantes')}</h3>
                <table className="rp-table" aria-label={tr('Indicadores')}>
                  <thead><tr><th scope="col">{tr('Indicador')}</th><th scope="col">{prevName}</th><th scope="col">{curName}</th></tr></thead>
                  <tbody>{ratios.map(([name, get]) => <tr key={name}><td>{name}</td><td>{get(prev)}</td><td>{get(cur)}</td></tr>)}</tbody>
                </table>
              </div>
            </div>
          </section>

          <section>
            <Ribbon icon="card">{tr('Composición')}</Ribbon>
            <div className="rp-panel rp-cols">
              <div><h3>{tr('Gastos por categoría (S/)')}</h3><Donut slices={f.rows} empty={tr('Sin gastos en este periodo.')} /></div>
              <div><h3>{tr('Ingresos por fuente (S/)')}</h3><Donut slices={incomeSlices} empty={tr('Sin ingresos en este periodo.')} /></div>
              <div><h3>{tr('Deudas por acreedor (S/)')}</h3><Donut slices={debtSlices} empty={tr('Sin deudas pendientes.')} /></div>
            </div>
          </section>

          <section>
            {/* Saldos y metas son de hoy, aunque el reporte sea de otro periodo. */}
            <Ribbon icon="wallet" aside={tr('Al {a}', { a: t.split('-').reverse().join('/') })}>{tr('Cuentas, presupuesto y metas')}</Ribbon>
            <ReportPlan
              accounts={accounts}
              freeCents={accounts.configured && plan.spend ? plan.spend.data.freeCents : null}
              budgets={budgetRows(f.movements, f.cats, budgetMonth)}
              budgetMonth={budgetMonth}
              goals={plan.goals}
            />
          </section>

          <div className="rp-bottom">
            <section>
              <Ribbon icon="calendar">{tr('Deudas y pagos')}</Ribbon>
              <div className="rp-panel">
                <h3>{tr('Avance de las deudas')}</h3>
                {shownDebts.length === 0 ? <p className="rp-empty">{tr('Sin deudas pendientes.')}</p> : shownDebts.map(d => {
                  const pct = debtProgressPct(d, f.pays)
                  return (
                    <div className="rp-debt" key={d.id}>
                      <span>{d.counterparty}</span><i><b style={{ width: `${pct}%` }} /></i><em>{tr('{a} % pagado', { a: pct })}</em>
                    </div>
                  )
                })}
                <h3>{tr('Próximos pagos')}</h3>
                {bills.length === 0 ? <p className="rp-empty">{tr('No hay pagos en los próximos 30 días.')}</p> : (
                  <table className="rp-table rp-table--plain" aria-label={tr('Próximos pagos')}>
                    <tbody>{bills.map(b => {
                      const late = daysBetween(t, b.dueDate) < 0
                      return <tr key={b.id}><td>{b.concept}</td><td className={late ? 'neg' : undefined}>{late ? tr('Vencido') : b.dueDate.split('-').reverse().join('/')}</td><td>{formatPEN(b.amountCents)}</td></tr>
                    })}</tbody>
                  </table>
                )}
              </div>
            </section>
            <section>
              <Ribbon icon="chart">{tr('Tendencia de 6 meses')}</Ribbon>
              <div className="rp-panel"><h3>{tr('Ingresos y gastos (S/)')}</h3><TrendChart data={trend} /></div>
            </section>
          </div>
          <p className="rp-foot">{tr('Montos en soles (S/). Generado con Finance a partir de los registros del hogar.')}</p>
        </article>
      </div>
    </section>
  )
}
