import type { CategoryRow } from '../../domain/stats'
import { Money } from './Money'
import { pct, t } from '../../i18n'


export function Change({ value }: { value: number | null }) {
  if (value === null) return <span className="muted">{t('nuevo')}</span>
  if (value === 0) return <span className="muted">= 0 %</span>
  return <span className={value > 0 ? 'up' : 'down'}>{value > 0 ? '▲' : '▼'} {pct(Math.abs(value))}</span>
}

export function CategoryTable({ rows, totalCents }: { rows: CategoryRow[]; totalCents: number }) {
  return (
    <table className="cat-table" aria-label={t('Gastos por categoría')}>
      <thead>
        <tr>
          <th>{t('Categoría')}</th>
          <th className="r">{t('Monto')}</th>
          <th className="r">%</th>
          <th className="r">{t('vs. anterior')}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(r => (
          <tr key={r.categoryId}>
            <td><span className="dot" style={{ background: r.color }} />{r.name}</td>
            <td className="r"><Money cents={r.cents} /></td>
            <td className="r">{pct(r.pct)}</td>
            <td className="r"><Change value={r.changePct} /></td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th>{t('Total')}</th>
          <th className="r"><Money cents={totalCents} /></th>
          <th className="r">{rows.length ? pct(100) : '—'}</th>
          <th />
        </tr>
      </tfoot>
    </table>
  )
}
