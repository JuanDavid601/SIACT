
import { useEffect, useState } from "react";
import {
  UserPlus,
  KeyRound,
  UserX,
  UserCheck,
  RefreshCw,
  X,
  Save,
  ShieldCheck,
} from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/auth.context";
import "./usuarios.css";

const ROLES = {
  SUPER_ADMINISTRADOR: "Super administrador",
  ADMINISTRADOR: "Administrador",
  USUARIO_NORMAL: "Usuario normal",
};

const FORM_INICIAL = {
  nombre: "",
  apellido: "",
  correo: "",
  contrasena: "",
  rol: "USUARIO_NORMAL",
};

export default function Usuarios() {
  const { usuario: yo } = useAuth();

  const [usuarios, setUsuarios] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [intento, setIntento] = useState(0);

  const [formAbierto, setFormAbierto] = useState(false);
  const [form, setForm] = useState(FORM_INICIAL);
  const [errorForm, setErrorForm] = useState("");
  const [enviando, setEnviando] = useState(false);

  const [objetivo, setObjetivo] = useState(null);
  const [nuevaClave, setNuevaClave] = useState("");
  const [errorClave, setErrorClave] = useState("");
  const [guardandoClave, setGuardandoClave] = useState(false);

  const [cambiandoRol, setCambiandoRol] = useState(null);

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    setError("");

    api("/api/usuarios")
      .then((r) => vigente && setUsuarios(r.datos))
      .catch(() => vigente && setError("No se pudieron cargar los usuarios."))
      .finally(() => vigente && setCargando(false));

    return () => {
      vigente = false;
    };
  }, [intento]);

  const recargar = () => setIntento((i) => i + 1);

  function cambiarForm(evento) {
    const { name, value } = evento.target;
    setForm((previo) => ({ ...previo, [name]: value }));
  }

  async function crear(evento) {
    evento.preventDefault();
    setErrorForm("");
    setEnviando(true);

    try {
      await api("/api/usuarios", {
        method: "POST",
        body: form,
      });

      setAviso(`Usuario ${form.nombre} ${form.apellido} creado.`);
      setForm(FORM_INICIAL);
      setFormAbierto(false);
      recargar();
    } catch (e) {
      if (e.status === 409) setErrorForm(e.message);
      else if (e.status === 400) {
        setErrorForm(
          "Revisa los datos: la contraseña debe tener al menos 10 caracteres y el correo ser válido.",
        );
      } else {
        setErrorForm("No se pudo crear el usuario.");
      }
    } finally {
      setEnviando(false);
    }
  }

  async function cambiarRol(u, nuevoRol) {
    if (nuevoRol === u.rol || cambiandoRol !== null) return;

    const nombreRol = ROLES[nuevoRol] ?? nuevoRol;

    if (
      !window.confirm(
        `¿Seguro que quieres cambiar el rol de ${u.nombre} ${u.apellido} a ${nombreRol}?`,
      )
    ) {
      return;
    }

    setAviso("");
    setError("");
    setCambiandoRol(u.id);

    try {
      await api(`/api/usuarios/${u.id}/rol`, {
        method: "PATCH",
        body: { rol: nuevoRol },
      });

      setAviso(
        `Rol de ${u.nombre} ${u.apellido} actualizado a ${nombreRol}.`,
      );

      recargar();
    } catch (e) {
      setError(e.message || "No se pudo cambiar el rol del usuario.");
    } finally {
      setCambiandoRol(null);
    }
  }

  async function cambiarEstado(u) {
    const nuevo = u.estado === "ACTIVO" ? "INACTIVO" : "ACTIVO";
    const verbo = nuevo === "INACTIVO" ? "desactivar" : "activar";

    if (
      !window.confirm(
        `¿Seguro que quieres ${verbo} a ${u.nombre} ${u.apellido}?`,
      )
    ) {
      return;
    }

    setAviso("");
    setError("");

    try {
      await api(`/api/usuarios/${u.id}/estado`, {
        method: "PATCH",
        body: { estado: nuevo },
      });

      setAviso(
        `Usuario ${u.nombre} ${u.apellido}: ${
          nuevo === "ACTIVO" ? "activado" : "desactivado"
        }.`,
      );

      recargar();
    } catch (e) {
      setError(e.message || "No se pudo cambiar el estado.");
    }
  }

  async function restablecer(evento) {
    evento.preventDefault();
    setErrorClave("");
    setGuardandoClave(true);

    try {
      await api(`/api/usuarios/${objetivo.id}/contrasena`, {
        method: "PATCH",
        body: { contrasena: nuevaClave },
      });

      setAviso(
        `Contraseña de ${objetivo.nombre} ${objetivo.apellido} actualizada.`,
      );

      setObjetivo(null);
      setNuevaClave("");
    } catch (e) {
      setErrorClave(
        e.status === 400
          ? "La contraseña debe tener al menos 10 caracteres."
          : "No se pudo actualizar la contraseña.",
      );
    } finally {
      setGuardandoClave(false);
    }
  }

  return (
    <section className="usuarios" aria-label="Gestión de usuarios">
      <header className="usuarios__encabezado">
        <div>
          <h1>Usuarios</h1>
          <p>
            Crea cuentas, administra roles, cambia estados y restablece
            contraseñas.
          </p>
        </div>

        <button
          type="button"
          className="usuarios__nuevo"
          onClick={() => setFormAbierto((v) => !v)}
          aria-expanded={formAbierto}
        >
          {formAbierto ? (
            <X size={18} aria-hidden="true" />
          ) : (
            <UserPlus size={18} aria-hidden="true" />
          )}
          {formAbierto ? "Cerrar" : "Nuevo usuario"}
        </button>
      </header>

      {aviso && (
        <p className="usuarios__aviso" role="status">
          {aviso}
        </p>
      )}

      {error && (
        <div className="usuarios__error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={recargar}>
            <RefreshCw size={15} aria-hidden="true" />
            Reintentar
          </button>
        </div>
      )}

      {formAbierto && (
        <form className="usuarios__panel" onSubmit={crear}>
          <h2>Nuevo usuario</h2>

          <div className="usuarios__rejilla">
            <label>
              Nombre
              <input
                name="nombre"
                value={form.nombre}
                onChange={cambiarForm}
                required
                maxLength={150}
                autoFocus
              />
            </label>

            <label>
              Apellido
              <input
                name="apellido"
                value={form.apellido}
                onChange={cambiarForm}
                required
                maxLength={150}
              />
            </label>

            <label>
              Correo electrónico
              <input
                name="correo"
                type="email"
                value={form.correo}
                onChange={cambiarForm}
                required
                autoComplete="off"
              />
            </label>

            <label>
              Contraseña inicial
              <input
                name="contrasena"
                type="password"
                value={form.contrasena}
                onChange={cambiarForm}
                required
                minLength={10}
                autoComplete="new-password"
              />
              <small>Mínimo 10 caracteres.</small>
            </label>

            <label>
              Rol
              <select name="rol" value={form.rol} onChange={cambiarForm}>
                {Object.entries(ROLES).map(([valor, texto]) => (
                  <option key={valor} value={valor}>
                    {texto}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {errorForm && (
            <p className="usuarios__error-linea" role="alert">
              {errorForm}
            </p>
          )}

          <div className="usuarios__acciones">
            <button
              type="submit"
              className="usuarios__guardar"
              disabled={enviando}
            >
              <Save size={18} aria-hidden="true" />
              {enviando ? "Guardando..." : "Crear usuario"}
            </button>
          </div>
        </form>
      )}

      {objetivo && (
        <form className="usuarios__panel" onSubmit={restablecer}>
          <h2>
            Restablecer contraseña de {objetivo.nombre} {objetivo.apellido}
          </h2>

          <label>
            Nueva contraseña
            <input
              type="password"
              value={nuevaClave}
              onChange={(e) => setNuevaClave(e.target.value)}
              required
              minLength={10}
              autoComplete="new-password"
              autoFocus
            />
            <small>
              Mínimo 10 caracteres. Entrégasela al usuario por un canal seguro.
            </small>
          </label>

          {errorClave && (
            <p className="usuarios__error-linea" role="alert">
              {errorClave}
            </p>
          )}

          <div className="usuarios__acciones">
            <button
              type="button"
              className="usuarios__cancelar"
              onClick={() => {
                setObjetivo(null);
                setNuevaClave("");
                setErrorClave("");
              }}
            >
              Cancelar
            </button>

            <button
              type="submit"
              className="usuarios__guardar"
              disabled={guardandoClave}
            >
              <KeyRound size={18} aria-hidden="true" />
              {guardandoClave ? "Guardando..." : "Guardar contraseña"}
            </button>
          </div>
        </form>
      )}

      <div className="usuarios__tabla">
        <table>
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Correo</th>
              <th>Rol</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>

          <tbody>
            {usuarios.map((u) => {
              const esYo = u.id === yo.id;
              const activo = u.estado === "ACTIVO";

              return (
                <tr key={u.id}>
                  <td>
                    {u.nombre} {u.apellido}
                    {esYo && (
                      <small className="usuarios__yo"> (tú)</small>
                    )}
                  </td>

                  <td>{u.correoElectronico}</td>

                  <td>
                    {esYo ? (
                      <span className="usuarios__rol-propio">
                        <ShieldCheck size={15} aria-hidden="true" />
                        {ROLES[u.rol] ?? u.rol}
                      </span>
                    ) : (
                      <select
                        className="usuarios__rol-select"
                        value={u.rol}
                        disabled={cambiandoRol !== null}
                        onChange={(e) => cambiarRol(u, e.target.value)}
                        aria-label={`Cambiar rol de ${u.nombre} ${u.apellido}`}
                      >
                        {Object.entries(ROLES).map(([valor, texto]) => (
                          <option key={valor} value={valor}>
                            {texto}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>

                  <td>
                    <span
                      className={`usuarios__estado usuarios__estado--${
                        activo ? "activo" : "inactivo"
                      }`}
                    >
                      {activo ? "Activo" : "Inactivo"}
                    </span>
                  </td>

                  <td>
                    <div className="usuarios__botones">
                      <button
                        type="button"
                        onClick={() => {
                          setObjetivo(u);
                          setNuevaClave("");
                          setErrorClave("");
                          setFormAbierto(false);
                        }}
                      >
                        <KeyRound size={16} aria-hidden="true" />
                        Contraseña
                      </button>

                      <button
                        type="button"
                        onClick={() => cambiarEstado(u)}
                        disabled={esYo}
                        title={
                          esYo
                            ? "No puedes cambiar tu propio estado"
                            : undefined
                        }
                      >
                        {activo ? (
                          <UserX size={16} aria-hidden="true" />
                        ) : (
                          <UserCheck size={16} aria-hidden="true" />
                        )}
                        {activo ? "Desactivar" : "Activar"}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {cargando && (
          <p className="usuarios__vacio">Cargando usuarios...</p>
        )}

        {!cargando && !error && usuarios.length === 0 && (
          <p className="usuarios__vacio">
            No hay usuarios registrados.
          </p>
        )}
      </div>
    </section>
  );
}
