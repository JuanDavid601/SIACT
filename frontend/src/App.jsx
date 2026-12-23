
import { Routes, Route, Navigate } from "react-router-dom";
import RutaProtegida from "./components/ruta.protegida";
import Layout from "./components/Layout";
import Login from "./pages/login";
import Dashboard from "./pages/dashboard";
import Activos from "./pages/activos";
import DetalleActivo from "./pages/detalle_Activos";
import NuevoActivo from "./pages/nuevo_activo";
import Usuarios from "./pages/usuarios";
import Dependencias from "./pages/Dependencias";
import Reportes from "./pages/reportes";

const GESTION = ["ADMINISTRADOR", "SUPER_ADMINISTRADOR"];
const SOLO_SUPER = ["SUPER_ADMINISTRADOR"];

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route element={<RutaProtegida />}>
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/activos" element={<Activos />} />

          <Route element={<RutaProtegida roles={GESTION} />}>
            <Route path="/activos/nuevo" element={<NuevoActivo />} />
            <Route path="/activos/:id/editar" element={<NuevoActivo />} />
          </Route>

          <Route path="/activos/:id" element={<DetalleActivo />} />

          <Route element={<RutaProtegida roles={SOLO_SUPER} />}>
            <Route path="/usuarios" element={<Usuarios />} />
          </Route>

          <Route element={<RutaProtegida roles={GESTION} />}>
            <Route path="/dependencias" element={<Dependencias />} />
          </Route>

          <Route path="/reportes" element={<Reportes />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
