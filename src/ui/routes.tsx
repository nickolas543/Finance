import { Route } from 'react-router'
import { QuickEntry } from './screens/QuickEntry'
import { Dashboard } from './screens/Dashboard'
import { Movements } from './screens/Movements'
import { Stats } from './screens/Stats'
import { Debts } from './screens/Debts'
import { Bills } from './screens/Bills'
import { Report } from './screens/Report'

function Pending({ name }: { name: string }) {
  return <h1>{name}</h1>
}

export const AppRoutes = (
  <>
    <Route index element={<Dashboard />} />
    <Route path="rapido" element={<QuickEntry />} />
    <Route path="movimientos" element={<Movements />} />
    <Route path="estadisticas" element={<Stats />} />
    <Route path="deudas" element={<Debts />} />
    <Route path="pagos" element={<Bills />} />
    <Route path="reporte" element={<Report />} />
    <Route path="ajustes" element={<Pending name="Ajustes" />} />
  </>
)
