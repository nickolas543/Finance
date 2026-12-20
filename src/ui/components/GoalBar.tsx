import { goalAdvice, type GoalStatus } from '../../domain/goals'
import { t } from '../../i18n'

/** Barra de avance de una meta. Lleno es bueno: por eso no usa los colores del presupuesto. */
export function GoalBar({ status }: { status: GoalStatus }) {
  return (
    <div
      className={`bar${status.state === 'done' ? ' bar--done' : ''}`}
      role="progressbar"
      aria-label={t('Avance de {a}', { a: status.goal.name })}
      aria-valuenow={status.pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={`${status.pct} %. ${goalAdvice(status)}`}
    >
      <span style={{ width: `${status.pct}%` }} />
    </div>
  )
}
