import { useSearchParams } from 'react-router'
import { daysBetween, periodLabel, periodOf, type Period } from '../../domain/dates'
import { debtBalance, debtProgressPct } from '../../domain/debts'
import { formatPEN } from '../../domain/money'
import { useApp } from '../AppContext'
import { BarChart6 } from '../components/BarChart6'
import { CategoryTable } from '../components/CategoryTable'
import { PieChart } from '../components/PieChart'
import { Icon, Mark } from '../components/Icon'
import { useFinance } from '../hooks/useFinance'
import { printPage } from '../printPage'
import '../styles/print.css'

export const REPORT_LIMITS = { categories: 8, debts: 5, bills: 6 }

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

export function Report() {
  const { today } = useApp()
  const [params, setParams] = useSearchParams()
  const period = parsePeriodParam(params.get('periodo')) ?? periodOf(today(), 'month')
  const f = useFinance(period, { maxRows: REPORT_LIMITS.categories })
  if (!f) return <p className="loading">Cargando…</p>

  const t = today()
  const openDebts = f.debts.filter(d => debtBalance(d, f.pays) > 0).sort((a, b) => debtBalance(b, f.pays) - debtBalance(a, f.pays))
  const bills = f.upcoming.slice(0, REPORT_LIMITS.bills)
  const set = (p: Period) => setParams({ periodo: toParam(p) })

  return (
    <section>
      <div className="report-tools no-print">
        <label className="field">
          <span>Tipo de reporte</span>
          <select className="input" value={period.kind} onChange={e => set(periodOf(t, e.target.value as Period['kind']))}>
            <option value="month">Mensual</option>
            <option value="quarter">Trimestral</option>
            <option value="year">Anual</option>
          </select>
        </label>
        {period.kind === 'month' && (
          <label className="field">
            <span>Mes</span>
            <input className="input" type="month" value={toParam(period)} max={t.slice(0, 7)} onChange={e => { const p = parsePeriodParam(e.target.value); if (p) set(p) }} />
          </label>
        )}
        {period.kind !== 'month' && (
          <label className="field">
            <span>Año</span>
            <input className="input" type="number" value={period.year} onChange={e => set({ ...period, year: Number(e.target.value) || period.year })} />
          </label>
        )}
        {period.kind === 'quarter' && (
          <label className="field">
            <span>Trimestre</span>
            <select className="input" value={period.index} onChange={e => set({ ...period, index: Number(e.target.value) })}>
              {[1, 2, 3, 4].map(i => <option key={i} value={i}>{i}</option>)}
            </select>
          </label>
        )}
        <button type="button" className="btn btn--primary" onClick={() => printPage(`Finance ${toParam(period)}`)}><Icon name="print" size={20} /> Imprimir o guardar PDF</button>
      </div>

      <div className="sheet-wrap">
        <article className="sheet">
          <header className="sheet__head">
            <div className="sheet__brand"><Mark size={26} /> Finance</div>
            <div className="sheet__title">
              <h1>Finanzas de la casa</h1>
              <p><span className="cap">{periodLabel(period)}</span> · emitido el {t.split('-').reverse().join('/')}</p>
            </div>
          </header>

          <div className="sheet__kpis">
            <div className="sheet__kpi"><p>Ingresos</p><b>{formatPEN(f.summary.incomeCents)}</b></div>
            <div className="sheet__kpi"><p>Gastos</p><b>{formatPEN(f.summary.expenseCents)}</b></div>
            <div className="sheet__kpi sheet__kpi--main" aria-label="Saldo"><p>Saldo</p><b className={f.summary.balanceCents < 0 ? 'neg' : 'pos'}>{formatPEN(f.summary.balanceCents)}</b></div>
            <div className="sheet__kpi"><p>Deuda total</p><b>{formatPEN(f.debt.iOweCents)}</b></div>
          </div>

          <section style={{ marginBottom: '5mm' }}>
            <h2>Gastos por categoría</h2>
            {f.rows.length === 0 ? <p>Sin gastos en este periodo.</p> : (
              <div className="sheet__cats">
                <PieChart rows={f.rows} size={165} animate={false} />
                <CategoryTable rows={f.rows} totalCents={f.summary.expenseCents} />
              </div>
            )}
          </section>

          <div className="sheet__row">
            <section>
              <h2>Gastos de los últimos 6 meses (S/)</h2>
              <BarChart6 data={f.monthly} width={330} height={150} animate={false} />
            </section>
            <section>
              <h2>Deudas</h2>
              {openDebts.length === 0 ? <p>Sin deudas pendientes.</p> : (
                <table className="mini">
                  <tbody>
                    {openDebts.slice(0, REPORT_LIMITS.debts).map(d => (
                      <tr key={d.id}>
                        <td>{d.counterparty}{d.direction === 'owed_to_me' && ' (me debe)'}</td>
                        <td className="r">{formatPEN(debtBalance(d, f.pays))}</td>
                        <td className="r">{debtProgressPct(d, f.pays)} % pagado</td>
                      </tr>
                    ))}
                    {openDebts.length > REPORT_LIMITS.debts && (
                      <tr><td colSpan={3}>y {openDebts.length - REPORT_LIMITS.debts} más…</td></tr>
                    )}
                  </tbody>
                </table>
              )}
            </section>
          </div>

          <div className="sheet__row">
            <section>
              <h2>Próximos pagos</h2>
              {bills.length === 0 ? <p>No hay pagos en los próximos 30 días.</p> : (
                <table className="mini">
                  <tbody>
                    {bills.map(b => {
                      const d = daysBetween(t, b.dueDate)
                      return (
                        <tr key={b.id}>
                          <td>{b.concept}</td>
                          <td className={d < 0 ? 'neg' : undefined}>{d < 0 ? 'Vencido' : b.dueDate.split('-').reverse().join('/')}</td>
                          <td className="r">{formatPEN(b.amountCents)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
            </section>
            <section>
              <h2>Resumen</h2>
              <ul className="summary">{f.sentences.map(s => <li key={s}>{s}</li>)}</ul>
            </section>
          </div>
          <p className="sheet__foot">Montos en soles (S/). Generado con Finance a partir de los registros del hogar.</p>
        </article>
      </div>
    </section>
  )
}
