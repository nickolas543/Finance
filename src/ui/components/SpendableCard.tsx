import { Link } from 'react-router'
import { monthName } from '../../domain/dates'
import { formatPEN } from '../../domain/money'
import type { Spendable } from '../../domain/spendable'
import { Money } from './Money'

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
    <div className="card" aria-label="Cuánto puedes gastar">
      <h2>{short ? (goalsCents > 0 ? 'Te falta para tus pagos y metas' : 'Te falta para los pagos de este mes') : 'Puedes gastar'}</h2>
      <p className={`budget__total${short ? ' neg' : ''}`}><Money cents={Math.abs(freeCents)} /></p>
      {freeCents > 0 && (
        <p className="spend__day">
          {daysLeft === 1 ? 'Hoy es el último día del mes.' : <>Unos <b>{formatPEN(perDayCents)} por día</b> hasta el {d} de {monthName(m)}.</>}
        </p>
      )}
      <dl className="spend">
        <div><dt>{fromAccounts ? 'Tienes' : 'Te queda de lo que anotaste'}</dt><dd><Money cents={haveCents} /></dd></div>
        <div>
          <dt><Link to="/pagos">{bills.count === 0 ? 'Sin pagos pendientes este mes' : bills.count === 1 ? '1 pago que falta' : `${bills.count} pagos que faltan`}</Link></dt>
          {bills.count > 0 && <dd>−<Money cents={bills.cents} /></dd>}
        </div>
        {debts.cents > 0 && (
          <div>
            <dt><Link to="/deudas">{debts.count === 1 ? '1 deuda que vence' : `${debts.count} deudas que vencen`}</Link></dt>
            <dd>−<Money cents={debts.cents} /></dd>
          </div>
        )}
        {goalsCents > 0 && <div><dt><Link to="/metas">Separado para metas</Link></dt><dd>−<Money cents={goalsCents} /></dd></div>}
      </dl>
      {nextMonthCents > 0 && <p className="level--near spend__note">Guarda {formatPEN(nextMonthCents)}: vencen en los primeros días del próximo mes.</p>}
      {cardDebtCents > 0 && <p className="list__sub spend__note">No descuenta los {formatPEN(cardDebtCents)} que debes en tarjetas de crédito.</p>}
    </div>
  )
}
