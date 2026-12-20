import { Link } from 'react-router'
import { monthName } from '../../domain/dates'
import { formatPEN } from '../../domain/money'
import type { Spendable } from '../../domain/spendable'
import { Money } from './Money'
import { t } from '../../i18n'

type Props = {
  data: Spendable
  haveCents: number
  /** Los saldos salen de las cuentas; si no, de lo anotado este mes. */
  fromAccounts: boolean
  cardDebtCents: number
}

/** "¿Cuánto puedo gastar?": lo que se tiene menos lo que falta pagar este mes, con la cuenta a la vista. */
export function SpendableCard({ data, haveCents, fromAccounts, cardDebtCents }: Props) {
  const { freeCents, perDayCents, daysLeft, until, bills, debts, goalsCents, nextMonthCents } = data
  const [, m, d] = until.split('-').map(Number)
  const short = freeCents < 0
  return (
    <div className="card" aria-label={t('Cuánto puedes gastar')}>
      <h2>{short ? (goalsCents > 0 ? t('Te falta para tus pagos y metas') : t('Te falta para los pagos de este mes')) : t('Puedes gastar')}</h2>
      <p className={`budget__total${short ? ' neg' : ''}`}><Money cents={Math.abs(freeCents)} /></p>
      {freeCents > 0 && (
        <p className="spend__day">
          {daysLeft === 1 ? t('Hoy es el último día del mes.') : <>{t('Unos')}{' '}<b>{formatPEN(perDayCents)}{' '}{t('por día')}</b>{' '}{t('hasta el')}{' '}{t('{d} de {mes}', { d, mes: monthName(m) })}.</>}
        </p>
      )}
      <dl className="spend">
        <div><dt>{fromAccounts ? t('Tienes') : t('Te queda de lo que anotaste')}</dt><dd><Money cents={haveCents} /></dd></div>
        <div>
          <dt><Link to="/pagos">{bills.count === 0 ? t('Sin pagos pendientes este mes') : bills.count === 1 ? '1 pago que falta' : t('{a} pagos que faltan', { a: bills.count })}</Link></dt>
          {bills.count > 0 && <dd>−<Money cents={bills.cents} /></dd>}
        </div>
        {debts.cents > 0 && (
          <div>
            <dt><Link to="/deudas">{debts.count === 1 ? '1 deuda que vence' : t('{a} deudas que vencen', { a: debts.count })}</Link></dt>
            <dd>−<Money cents={debts.cents} /></dd>
          </div>
        )}
        {goalsCents > 0 && <div><dt><Link to="/metas">{t('Separado para metas')}</Link></dt><dd>−<Money cents={goalsCents} /></dd></div>}
      </dl>
      {nextMonthCents > 0 && <p className="level--near spend__note">{t('Guarda {a}: vencen en los primeros días del próximo mes.', { a: formatPEN(nextMonthCents) })}</p>}
      {cardDebtCents > 0 && <p className="list__sub spend__note">{t('No descuenta los {a} que debes en tarjetas de crédito.', { a: formatPEN(cardDebtCents) })}</p>}
    </div>
  )
}
