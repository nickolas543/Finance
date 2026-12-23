import { useState } from 'react'
import { periodLabel, periodOf, previousPeriod, type Period } from '../../domain/dates'
import { useApp } from '../AppContext'
import { BarChart6 } from '../components/BarChart6'
import { CategoryTable } from '../components/CategoryTable'
import { Money } from '../components/Money'
import { PieChart } from '../components/PieChart'
import { useFinance } from '../hooks/useFinance'
import { t, tk } from '../../i18n'

function nextPeriod(p: Period): Period {
  if (p.kind === 'year') return { ...p, year: p.year + 1 }
  const size = p.kind === 'month' ? 12 : 4
  return p.index === size ? { ...p, year: p.year + 1, index: 1 } : { ...p, index: p.index + 1 }
}

const KINDS = [['month', tk('Mes')], ['quarter', tk('Trimestre')], ['year', tk('Año')]] as const

export function Stats() {
  const { today } = useApp()
  const [period, setPeriod] = useState<Period>(() => periodOf(today(), 'month'))
  const f = useFinance(period)
  if (!f) return <p className="loading">{t('Cargando…')}</p>
  const current = periodOf(today(), period.kind)
  const atCurrent = period.year === current.year && period.index === current.index

  return (
    <section>
      <p className="lead">{t('Mira en qué se va tu dinero. Usa ◀ y ▶ para ver otros meses.')}</p>
      <div className="tabs" role="tablist">
        {KINDS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={period.kind === k} onClick={() => setPeriod(periodOf(today(), k))}>
            {t(label)}
          </button>
        ))}
      </div>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: '1rem' }}>
        <button type="button" className="btn btn--small" aria-label={t('Periodo anterior')} onClick={() => setPeriod(previousPeriod(period))}>◀</button>
        <h1 style={{ margin: 0, textAlign: 'center', textTransform: 'capitalize' }}>{periodLabel(period)}</h1>
        <button type="button" className="btn btn--small" aria-label={t('Periodo siguiente')} disabled={atCurrent} onClick={() => setPeriod(nextPeriod(period))}>▶</button>
      </div>

      <div className="kpis">
        <div className="kpi"><p className="kpi__label">{t('Ingresos')}</p><p className="kpi__value pos"><Money cents={f.summary.incomeCents} /></p></div>
        <div className="kpi"><p className="kpi__label">{t('Gastos')}</p><p className="kpi__value neg"><Money cents={f.summary.expenseCents} /></p></div>
      </div>

      <div className="grid grid--2">
        <div className="card">
          <h2>{t('¿En qué se gastó?')}</h2>
          {f.rows.length === 0 ? <p className="empty">{t('Sin gastos en este periodo.')}</p> : (
            <>
              <div style={{ display: 'grid', placeItems: 'center' }}><PieChart rows={f.rows} size={200} /></div>
              <CategoryTable rows={f.rows} totalCents={f.summary.expenseCents} />
            </>
          )}
        </div>
        <div className="card">
          <h2>{t('Últimos 6 meses')}</h2>
          <BarChart6 data={f.monthly} responsive />
          <h2 style={{ marginTop: '1rem' }}>{t('Resumen')}</h2>
          <ul>{f.sentences.map(s => <li key={s}>{s}</li>)}</ul>
        </div>
      </div>
    </section>
  )
}
