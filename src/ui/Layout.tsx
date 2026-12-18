import { NavLink, Outlet } from 'react-router'
import { SyncBadge } from './components/SyncBadge'

const MAIN = [
  { to: '/', label: 'Inicio', icon: '🏠' },
  { to: '/movimientos', label: 'Movimientos', icon: '📋' },
  { to: '/rapido', label: 'Registrar', icon: '＋', primary: true },
  { to: '/estadisticas', label: 'Estadísticas', icon: '📊' },
]
export const MORE = [
  { to: '/deudas', label: 'Deudas', icon: '💳' },
  { to: '/pagos', label: 'Pagos', icon: '📅' },
  { to: '/reporte', label: 'Reporte', icon: '🖨️' },
  { to: '/ajustes', label: 'Ajustes', icon: '⚙️' },
]

export function Layout() {
  return (
    <div className="shell">
      <nav className="nav" aria-label="Principal">
        <p className="nav__brand">Finanzas Claras</p>
        {MAIN.map(i => (
          <NavLink key={i.to} to={i.to} end={i.to === '/'} className={`nav__item${i.primary ? ' nav__item--primary' : ''}`}>
            <span aria-hidden="true">{i.icon}</span>
            {i.label}
          </NavLink>
        ))}
        {MORE.map(i => (
          <NavLink key={i.to} to={i.to} className="nav__item nav__item--desktop">
            <span aria-hidden="true">{i.icon}</span>
            {i.label}
          </NavLink>
        ))}
        <NavLink to="/mas" className="nav__item nav__item--mobile">
          <span aria-hidden="true">☰</span>
          Más
        </NavLink>
      </nav>
      <main className="content">
        <SyncBadge />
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
              <span aria-hidden="true">{i.icon}</span> {i.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </section>
  )
}
