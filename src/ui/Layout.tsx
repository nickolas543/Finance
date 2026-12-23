import { useEffect } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { Icon, Mark, type IconName } from './components/Icon'
import { NativeReminders } from './components/NativeReminders'
import { PlanNotice } from './components/Activation'
import { SyncNotice } from './components/SyncNotice'
import { Toasts } from './toast'
import { t, tk } from '../i18n'

type Item = { to: string; label: string; icon: IconName; primary?: boolean }
/** `help`: para qué sirve, en una frase; se lee en el menú Más. */
type MoreItem = Item & { help: string }

const MAIN: Item[] = [
  { to: '/', label: tk('Inicio'), icon: 'home' },
  { to: '/movimientos', label: tk('Movimientos'), icon: 'list' },
  { to: '/rapido', label: tk('Registrar'), icon: 'plus', primary: true },
  { to: '/estadisticas', label: tk('Estadísticas'), icon: 'chart' },
]
export const MORE: MoreItem[] = [
  { to: '/cuentas', label: tk('Cuentas'), help: tk('Cuánto tienes en efectivo, banco y Yape'), icon: 'wallet' },
  { to: '/presupuesto', label: tk('Presupuesto'), help: tk('Ponle un límite a tus gastos del mes'), icon: 'budget' },
  { to: '/metas', label: tk('Metas'), help: tk('Ahorra para algo y mira cuánto falta'), icon: 'goal' },
  { to: '/deudas', label: tk('Deudas'), help: tk('Lo que debes, lo que te deben y sus abonos'), icon: 'card' },
  { to: '/pagos', label: tk('Pagos'), help: tk('Recibos con fecha: te avisamos antes de que venzan'), icon: 'calendar' },
  { to: '/reporte', label: tk('Reporte'), help: tk('Resumen de una hoja para imprimir o guardar en PDF'), icon: 'print' },
  { to: '/ajustes', label: tk('Ajustes'), help: tk('Tu plan, idioma, categorías, PIN y respaldo'), icon: 'settings' },
]

export function Layout() {
  const { pathname } = useLocation()
  // Cada pantalla se abre desde arriba, no donde quedó la anterior.
  useEffect(() => {
    // Con llaves: en navegadores nuevos scrollTo devuelve una promesa y React solo admite una función.
    window.scrollTo(0, 0)
  }, [pathname])
  return (
    <div className="shell">
      <nav className="nav" aria-label={t('Principal')}>
        <p className="nav__brand"><Mark size={30} />{' '}{t('Finance')}</p>
        {MAIN.map(i => (
          <NavLink key={i.to} to={i.to} end={i.to === '/'} className={`nav__item${i.primary ? ' nav__item--primary' : ''}`}>
            <Icon name={i.icon} />
            {t(i.label)}
          </NavLink>
        ))}
        {MORE.map(i => (
          <NavLink key={i.to} to={i.to} className="nav__item nav__item--desktop">
            <Icon name={i.icon} />
            {t(i.label)}
          </NavLink>
        ))}
        <NavLink to="/mas" className="nav__item nav__item--mobile">
          <Icon name="more" />
          {t('Más')}
        </NavLink>
      </nav>
      <main className="content">
        <SyncNotice />
        <NativeReminders />
        <PlanNotice />
        <Outlet />
      </main>
      <Toasts />
    </div>
  )
}

export function More() {
  return (
    <section>
      <h1>{t('Más')}</h1>
      <ul className="menu">
        {MORE.map(i => (
          <li key={i.to}>
            <NavLink to={i.to} className="menu__item">
              <Icon name={i.icon} />
              <span className="menu__text">{t(i.label)}<small>{t(i.help)}</small></span>
              <span className="menu__go" aria-hidden="true"><Icon name="back" size={18} /></span>
            </NavLink>
          </li>
        ))}
      </ul>
    </section>
  )
}
