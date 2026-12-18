import { Link } from 'react-router'
import { isOverdue } from '../../domain/bills'
import { periodLabel, periodOf } from '../../domain/dates'
import { useApp } from '../AppContext'
import { Money } from '../components/Money'
import { PieChart } from '../components/PieChart'
import { useFinance } from '../hooks/useFinance'

export function Dashboard() {
  const { today } = useApp()
  const period = periodOf(today(), 'month')
  const f = useFinance(period)
  if (!f) return <p className="loading">Cargando…</p>

  return (
    <section>
      <h1>Resumen de {periodLabel(period)}</h1>

      <div className="kpis">
        <div className="kpi kpi--big" aria-label="Saldo del mes">
          <p className="kpi__label">Te queda este mes</p>
          <p className="kpi__value"><Money cents={f.summary.balanceCents} /></p>
        </div>
        <div className="kpi" aria-label="Ingresos">
          <p className="kpi__label">Ingresos</p>
          <p className="kpi__value pos"><Money cents={f.summary.incomeCents} /></p>
        </div>
        <div className="kpi" aria-label="Gastos">
          <p className="kpi__label">Gastos</p>
          <p className="kpi__value neg"><Money cents={f.summary.expenseCents} /></p>
        </div>
        <div className="kpi" aria-label="Deuda total" style={{ gridColumn: '1 / -1' }}>
          <p className="kpi__label">Deuda pendiente{f.debt.owedToMeCents > 0 && <> · te deben <Money cents={f.debt.owedToMeCents} /></>}</p>
          <p className="kpi__value"><Money cents={f.debt.iOweCents} /></p>
        </div>
      </div>

      <div className="actions" style={{ marginBottom: '1rem' }}>
        <Link to="/rapido" className="btn btn--primary">＋ Registrar gasto</Link>
        <Link to="/rapido" className="btn">Registrar ingreso</Link>
        <Link to="/deudas" className="btn">Pago de deuda</Link>
      </div>

      <div className="grid grid--2">
        <div className="card">
          <h2>Próximos pagos</h2>
          {f.upcoming.length === 0 ? (
            <p className="empty">No hay pagos en los próximos 30 días.</p>
          ) : (
            <ul className="list" aria-label="Próximos pagos">
              {f.upcoming.slice(0, 5).map(b => (
                <li key={b.id} className={isOverdue(b, today()) ? 'overdue' : ''}>
                  <div className="list__main">
                    <p className="list__title">{b.concept}</p>
                    <p className="list__sub">{isOverdue(b, today()) ? `Venció el ${b.dueDate}` : `Vence el ${b.dueDate}`}</p>
                  </div>
                  <span className="list__amount"><Money cents={b.amountCents} /></span>
                </li>
              ))}
            </ul>
          )}
          <Link to="/pagos">Ver todos los pagos</Link>
        </div>

        <div className="card">
          <h2>¿En qué se fue el dinero?</h2>
          {f.rows.length === 0 ? (
            <p className="empty">{f.sentences[0]}</p>
          ) : (
            <div className="row" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <PieChart rows={f.rows} size={150} />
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
          <Link to="/estadisticas">Ver estadísticas</Link>
        </div>
      </div>

      {f.rows.length > 0 && (
        <div className="card">
          <h2>Para tener en cuenta</h2>
          <ul>
            {f.sentences.map(s => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
