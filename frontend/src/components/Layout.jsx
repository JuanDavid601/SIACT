
import { useState, useEffect, useRef } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  House,
  Monitor,
  Users,
  Landmark,
  Wrench,
  History,
  ChartColumn,
  LogOut,
  Menu,
  X,
  ChevronDown,
} from "lucide-react";
import { useAuth } from "../context/auth.context";
import escudo from "../assets/escudo-risaralda.png";
import "./Layout.css";

const GESTION = ["ADMINISTRADOR", "SUPER_ADMINISTRADOR"];

const OPCIONES = [
  { ruta: "/dashboard", texto: "Inicio", icono: House, roles: null },
  { ruta: "/activos", texto: "Activos", icono: Monitor, roles: null },
  {
    ruta: "/usuarios",
    texto: "Usuarios",
    icono: Users,
    roles: ["SUPER_ADMINISTRADOR"],
  },
  {
    ruta: "/dependencias",
    texto: "Dependencias",
    icono: Landmark,
    roles: GESTION,
  },
  {
    ruta: "/mantenimientos",
    texto: "Mantenimientos",
    icono: Wrench,
    roles: GESTION,
    pronto: true,
  },
  {
    ruta: "/historial",
    texto: "Historial",
    icono: History,
    roles: null,
    pronto: true,
  },
  {
    ruta: "/reportes",
    texto: "Reportes",
    icono: ChartColumn,
    roles: GESTION,
  },
];

const ROLES_TEXTO = {
  SUPER_ADMINISTRADOR: "Super administrador",
  ADMINISTRADOR: "Administrador",
  USUARIO_NORMAL: "Usuario",
};

export default function Layout() {
  const { usuario, logout } = useAuth();

  const [menuAbierto, setMenuAbierto] = useState(false);
  const [perfilAbierto, setPerfilAbierto] = useState(false);

  const perfilRef = useRef(null);

  useEffect(() => {
    if (!perfilAbierto) return;
    const fuera = (e) => {
      if (
        perfilRef.current?.contains(e.target)) setPerfilAbierto(false);
    };

    const tecla = (e) => { e.key === "Escape" && setPerfilAbierto(false); };

    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", tecla);
    };
  }, [perfilAbierto]);

  const visibles = OPCIONES.filter(
    (o) =>
      !o.pronto &&
      (!o.roles || o.roles.includes(usuario.rol)),
  );

  const iniciales =
    `${usuario.nombre?.[0] ?? ""}${usuario.apellido?.[0] ?? ""}`.toUpperCase();

  return (
    <div className="layout">
      <aside
        className={`layout__menu ${
          menuAbierto ? "layout__menu--abierto" : ""
        }`}
      >
        <div className="layout__identidad">
          <img
            src={escudo}
            alt="Escudo del Departamento de Risaralda"
          />
          <span>Departamento de Risaralda</span>
        </div>

        <div className="layout__marca">
          <strong>SIACT</strong>
          <small>
            Sistema de Inventario de Activos Tecnológicos
          </small>
        </div>

        <nav aria-label="Menú principal">
          {visibles.map(({ ruta, texto, icono: Icono }) => (
            <NavLink
              key={ruta}
              to={ruta}
              className="layout__enlace"
              onClick={() => setMenuAbierto(false)}
            >
              <Icono size={20} aria-hidden="true" />
              {texto}
            </NavLink>
          ))}
        </nav>

        <div className="layout__pie">
          <strong>Gobernación de Risaralda</strong>
          <small>Secretaría TIC</small>
        </div>
      </aside>

      {menuAbierto && (
        <div
          className="layout__fondo"
          onClick={() => setMenuAbierto(false)}
          aria-hidden="true"
        />
      )}

      <div className="layout__principal">
        <header className="layout__barra">
          <button
            type="button"
            className="layout__hamburguesa"
            onClick={() => setMenuAbierto((v) => !v)}
            aria-label={menuAbierto ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={menuAbierto}
          >
            {menuAbierto ? <X size={24} /> : <Menu size={24} />}
          </button>

          <div className="layout__saludo">
            <h1>Bienvenido a SIACT</h1>
            <p>Gestión eficiente de nuestros activos tecnológicos</p>
          </div>

          <div className="layout__perfil" ref={perfilRef}>
            <button
              type="button"
              className="layout__usuario"
              onClick={() => setPerfilAbierto((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={perfilAbierto}
            >
              <span className="layout__avatar" aria-hidden="true">
                {iniciales}
              </span>

              <span className="layout__datos">
                <span>
                  {usuario.nombre} {usuario.apellido}
                </span>
                <small>
                  {ROLES_TEXTO[usuario.rol] ?? usuario.rol}
                </small>
              </span>

              <ChevronDown size={16} aria-hidden="true" />
            </button>

            {perfilAbierto && (
              <div className="layout__desplegable" role="menu">
                <div className="layout__desplegable-cabecera">
                  <strong>
                    {usuario.nombre} {usuario.apellido}
                  </strong>
                  <small>{usuario.correoElectronico}</small>
                </div>

                <button
                  type="button"
                  role="menuitem"
                  className="layout__opcion"
                  onClick={logout}
                >
                  <LogOut size={18} aria-hidden="true" />
                  Cerrar sesión
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="layout__contenido">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
