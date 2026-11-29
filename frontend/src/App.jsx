import { Routes, Route, Navigate } from "react-router-dom";
import RutaProtegida from "./components/ruta.protegida";
import Layout from "./components/Layout";
import Login from "./pages/login";
import Dashboard from "./pages/dashboard";
import Activos from "./pages/activos"
import DetalleActivo from "./pages/detalle_Activos";

export default function App() {
  // const [showNav, setShowNav] = useState(true);
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RutaProtegida />}>
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/activos" element={<Activos />} />
              <Route path="/activos/:id" element={<DetalleActivo />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />}
       />
    </Routes>
  );
}