import { NavLink, Outlet } from 'react-router'
import { Icon, Mark, type IconName } from './components/Icon'
import { NativeReminders } from './components/NativeReminders'
import { PlanNotice } from './components/Activation'
import { SyncBadge } from './components/SyncBadge'

type Item = { to: string; label: string; icon: IconName; primary?: boolean }

const MAIN: Item[] = [
  { to: '/', label: 'Inicio', icon: 'home' },
  { to: '/movimientos', label: 'Movimientos', icon: 'list' },
  { to: '/rapido', label: 'Registrar', icon: 'plus', primary: true },
  { to: '/estadisticas', label: 'Estadísticas', icon: 'chart' },
]
export const MORE: Item[] = [
  { to: '/cuentas', label: 'Cuentas', icon: 'wallet' },
  { to: '/presupuesto', label: 'Presupuesto', icon: 'budget' },
  { to: '/metas', label: 'Metas', icon: 'goal' },
  { to: '/deudas', label: 'Deudas', icon: 'card' },
  { to: '/pagos', label: 'Pagos', icon: 'calendar' },
  { to: '/reporte', label: 'Reporte', icon: 'print' },
  { to: '/ajustes', label: 'Ajustes', icon: 'settings' },
]

export function Layout() {
  return (
    <div className="shell">
      <nav className="nav" aria-label="Principal">
        <p className="nav__brand"><Mark size={30} /> Finance</p>
        {MAIN.map(i => (
          <NavLink key={i.to} to={i.to} end={i.to === '/'} className={`nav__item${i.primary ? ' nav__item--primary' : ''}`}>
            <Icon name={i.icon} />
            {i.label}
          </NavLink>
        ))}
        {MORE.map(i => (
          <NavLink key={i.to} to={i.to} className="nav__item nav__item--desktop">
            <Icon name={i.icon} />
            {i.label}
          </NavLink>
        ))}
        <NavLink to="/mas" className="nav__item nav__item--mobile">
          <Icon name="more" />
          Más
        </NavLink>
      </nav>
      <main className="content">
        <SyncBadge />
        <NativeReminders />
        <PlanNotice />
        <Outlet />
      </main>
    </div>
  )
}

export function More() {
  return (
    <section>
      <h1>Más</h1>
      <ul className="menu">
        {MORE.map(i => (
          <li key={i.to}>
            <NavLink to={i.to} className="menu__item">
              <Icon name={i.icon} /> {i.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </section>
  )
}
