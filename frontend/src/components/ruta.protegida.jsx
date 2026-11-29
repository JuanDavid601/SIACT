import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/auth.context";

export default function RutaProtegida({ roles }) {
  const { usuario, cargando } = useAuth();

  if (cargando) return <p>Cargando...</p>;
  if (!usuario) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(usuario.rol)) {
    return <p>No tienes permisos para ver esta página.</p>;
  }

  return <Outlet />;
}