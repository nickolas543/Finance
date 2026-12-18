import { Route } from 'react-router'
import { QuickEntry } from './screens/QuickEntry'
import { Dashboard } from './screens/Dashboard'
import { Movements } from './screens/Movements'

function Pending({ name }: { name: string }) {
  return <h1>{name}</h1>
}

export const AppRoutes = (
  <>
    <Route index element={<Dashboard />} />
    <Route path="rapido" element={<QuickEntry />} />
    <Route path="movimientos" element={<Movements />} />
    <Route path="estadisticas" element={<Pending name="Estadísticas" />} />
    <Route path="deudas" element={<Pending name="Deudas" />} />
    <Route path="pagos" element={<Pending name="Pagos" />} />
    <Route path="reporte" element={<Pending name="Reporte" />} />
    <Route path="ajustes" element={<Pending name="Ajustes" />} />
  </>
)
