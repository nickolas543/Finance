import { Route } from 'react-router'
import { Bills } from './screens/Bills'
import { Dashboard } from './screens/Dashboard'
import { Debts } from './screens/Debts'
import { Movements } from './screens/Movements'
import { QuickEntry, type RemoteParse } from './screens/QuickEntry'
import { Report } from './screens/Report'
import { Settings } from './screens/Settings'
import { Stats } from './screens/Stats'

export const appRoutes = (remoteParse?: RemoteParse) => (
  <>
    <Route index element={<Dashboard />} />
    <Route path="rapido" element={<QuickEntry remoteParse={remoteParse} />} />
    <Route path="movimientos" element={<Movements />} />
    <Route path="estadisticas" element={<Stats />} />
    <Route path="deudas" element={<Debts />} />
    <Route path="pagos" element={<Bills />} />
    <Route path="reporte" element={<Report />} />
    <Route path="ajustes" element={<Settings />} />
  </>
)
