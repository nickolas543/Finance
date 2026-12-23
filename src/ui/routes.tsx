import { lazy, Suspense, type ReactNode } from 'react'
import { Route } from 'react-router'
import { LegalPage } from './Legal'
import { Dashboard } from './screens/Dashboard'
import { QuickEntry, type RemoteParse } from './screens/QuickEntry'
import { t } from '../i18n'

// Inicio y Registrar van en el paquete principal; el resto se carga al abrirlo.
const Movements = lazy(() => import('./screens/Movements').then(m => ({ default: m.Movements })))
const Stats = lazy(() => import('./screens/Stats').then(m => ({ default: m.Stats })))
const Accounts = lazy(() => import('./screens/Accounts').then(m => ({ default: m.Accounts })))
const Budgets = lazy(() => import('./screens/Budgets').then(m => ({ default: m.Budgets })))
const Goals = lazy(() => import('./screens/Goals').then(m => ({ default: m.Goals })))
const Debts = lazy(() => import('./screens/Debts').then(m => ({ default: m.Debts })))
const Bills = lazy(() => import('./screens/Bills').then(m => ({ default: m.Bills })))
const Report = lazy(() => import('./screens/Report').then(m => ({ default: m.Report })))
const Settings = lazy(() => import('./screens/Settings').then(m => ({ default: m.Settings })))

/** Baja las demás pantallas mientras la persona mira Inicio, para que al tocarlas abran al instante. */
export const preloadScreens = () =>
  void Promise.all([import('./screens/Movements'), import('./screens/Stats'), import('./screens/Accounts'), import('./screens/Budgets'), import('./screens/Goals'), import('./screens/Debts'), import('./screens/Bills'), import('./screens/Report'), import('./screens/Settings')]).catch(() => {})

const page = (el: ReactNode) => <Suspense fallback={<p className="loading">{t('Cargando…')}</p>}>{el}</Suspense>

export const appRoutes = (remoteParse?: RemoteParse) => (
  <>
    <Route index element={<Dashboard />} />
    <Route path="rapido" element={<QuickEntry remoteParse={remoteParse} />} />
    <Route path="movimientos" element={page(<Movements />)} />
    <Route path="estadisticas" element={page(<Stats />)} />
    <Route path="cuentas" element={page(<Accounts />)} />
    <Route path="presupuesto" element={page(<Budgets />)} />
    <Route path="metas" element={page(<Goals />)} />
    <Route path="deudas" element={page(<Debts />)} />
    <Route path="pagos" element={page(<Bills />)} />
    <Route path="reporte" element={page(<Report />)} />
    <Route path="privacidad" element={<LegalPage doc="privacidad" />} />
    <Route path="terminos" element={<LegalPage doc="terminos" />} />
    <Route path="ajustes" element={page(<Settings />)} />
  </>
)
