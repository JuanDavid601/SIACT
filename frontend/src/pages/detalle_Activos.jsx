import { useEffect, useState } from "react";
import { Link, useParams, useLocation } from "react-router-dom";
import {
  ArrowLeft,
  Barcode,
  Building2,
  Calendar,
  FileText,
  Hash,
  Layers,
  RefreshCw,
  ShieldCheck,
  Tag,
  User,
  Wrench,
  History,
  ArchiveX,
  Pencil,
  Ban,
  X,
  Save,
} from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/auth.context";
import "./activos.css";
import "./detalle_Activos.css";

function obtenerFechaLocal() {
  const ahora = new Date();
  const anio = ahora.getFullYear();
  const mes = String(ahora.getMonth() + 1).padStart(2, "0");
  const dia = String(ahora.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

function formatearFecha(valor) {
  if (!valor) return "No registrada";
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return String(valor);

  return fecha.toLocaleString("es-CO", {
    dateStyle: "medium",
    timeZone: "UTC",
    timeStyle: "short",
  });
}

function formatearSoloFecha(valor) {
  if (!valor) return "No registrada";
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return String(valor);

  return fecha.toLocaleDateString("es-CO", {
    dateStyle: "medium",
  });
}

function CampoDetalle({ icono: Icono, etiqueta, valor }) {
  const texto =
    valor === null || valor === undefined || valor === ""
      ? "No registrado"
      : String(valor);

  return (
    <div className="detalle-activo__campo">
      <div className="detalle-activo__etiqueta">
        {Icono && <Icono size={16} aria-hidden="true" />}
        <span>{etiqueta}</span>
      </div>
      <p className="detalle-activo__valor">{texto}</p>
    </div>
  );
}

export default function DetalleActivo() {
  const { id } = useParams();
  const location = useLocation();
  const { usuario } = useAuth();

  const rolNormalizado = String(usuario?.rol ?? "")
    .trim()
    .toUpperCase();

  const esAdministrador = [
    "ADMINISTRADOR",
    "SUPER_ADMINISTRADOR",
  ].includes(rolNormalizado);

  const [activo, setActivo] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0);

  const [mostrarFormularioBaja, setMostrarFormularioBaja] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [fechaBaja, setFechaBaja] = useState(obtenerFechaLocal);
  const [numeroResolucion, setNumeroResolucion] = useState("");
  const [enviandoBaja, setEnviandoBaja] = useState(false);
  const [errorBaja, setErrorBaja] = useState("");
  const [mensajeExito, setMensajeExito] = useState("");

  const activoEstaDeBaja =
    String(activo?.estado ?? "").trim().toUpperCase() === "BAJA";

  useEffect(() => {
    let vigente = true;

    async function cargarDetalle() {
      setCargando(true);
      setError("");
      setActivo(null);
      setMostrarFormularioBaja(false);

      try {
        const respuesta = await api(`/api/activos/${id}`);

        if (!vigente) return;

        setActivo(respuesta.datos ?? respuesta);
      } catch (err) {
        if (!vigente) return;

        setError(
          err?.message || "No se pudo cargar la información del activo."
        );
      } finally {
        if (vigente) setCargando(false);
      }
    }

    cargarDetalle();

    return () => {
      vigente = false;
    };
  }, [id, intento]);

  const nombreUsuarioAsignado = activo?.usuario
    ? `${activo.usuario.nombre ?? ""} ${activo.usuario.apellido ?? ""}`.trim()
    : null;

  async function registrarBaja(evento) {
    evento.preventDefault();
    setErrorBaja("");
    setMensajeExito("");

    if (!motivo.trim()) {
      setErrorBaja("Debes indicar el motivo de la baja.");
      return;
    }

    if (!fechaBaja) {
      setErrorBaja("Debes seleccionar la fecha de baja.");
      return;
    }

    setEnviandoBaja(true);

    try {
      await api(`/api/activos/${id}/retiro`, {
        method: "POST",
        body: {
          motivo: motivo.trim(),
          fechaBaja,
          numeroResolucion: numeroResolucion.trim() || null,
        },
      });

      setMostrarFormularioBaja(false);
      setMotivo("");
      setFechaBaja(obtenerFechaLocal());
      setNumeroResolucion("");
      setMensajeExito("La baja del activo se registró correctamente.");

      setIntento((actual) => actual + 1);
    } catch (err) {
      setErrorBaja(
        err?.message || "No fue posible registrar la baja del activo."
      );
    } finally {
      setEnviandoBaja(false);
    }
  }

  function cancelarBaja() {
    setMostrarFormularioBaja(false);
    setErrorBaja("");
    setMotivo("");
    setFechaBaja(obtenerFechaLocal());
    setNumeroResolucion("");
  }

  return (
    <section className="detalle-activo" aria-label="Detalle del activo">
      <div className="detalle-activo__barra">
        <Link to={location.state?.volver ?? "/activos"} className="detalle-activo__volver">
          <ArrowLeft size={18} aria-hidden="true" />
          <span>Volver a activos</span>
        </Link>
      </div>

      {cargando && (
        <div className="detalle-activo__estado" aria-busy="true">
          Cargando información completa del activo...
        </div>
      )}

      {!cargando && error && (
        <div className="detalle-activo__error" role="alert">
          <p>{error}</p>
          <button type="button" onClick={() => setIntento((i) => i + 1)}>
            <RefreshCw size={15} aria-hidden="true" />
            Reintentar
          </button>
        </div>
      )}

      {!cargando && !error && activo && (
        <div className="detalle-activo__contenido">
          {esAdministrador && (
            <div className="detalle-activo__acciones">
              <Link
                to={`/activos/${activo.id}/editar`}
                className="detalle-activo__boton-editar"
              >
                <Pencil size={16} aria-hidden="true" />
                Editar activo
              </Link>

              {!activoEstaDeBaja && (
                <button
                  type="button"
                  className="detalle-activo__boton-baja"
                  onClick={() => {
                    setMostrarFormularioBaja(true);
                    setErrorBaja("");
                    setMensajeExito("");
                  }}
                  disabled={mostrarFormularioBaja}
                >
                  <Ban size={16} aria-hidden="true" />
                  Dar de baja
                </button>
              )}
            </div>
          )}

          {mensajeExito && (
            <div className="detalle-activo__exito" role="status">
              {mensajeExito}
            </div>
          )}

          {esAdministrador &&
            mostrarFormularioBaja &&
            !activoEstaDeBaja && (
              <form
                className="detalle-activo__formulario-baja"
                onSubmit={registrarBaja}
              >
                <div className="detalle-activo__formulario-cabecera">
                  <div>
                    <h2>Registrar baja del activo</h2>
                    <p>
                      Esta acción cambiará el estado del activo a BAJA y
                      registrará el retiro en su historial.
                    </p>
                  </div>

                  <button
                    type="button"
                    className="detalle-activo__cerrar-formulario"
                    onClick={cancelarBaja}
                    aria-label="Cerrar formulario"
                    disabled={enviandoBaja}
                  >
                    <X size={19} />
                  </button>
                </div>

                <div className="detalle-activo__formulario-grid">
                  <label className="detalle-activo__campo-formulario">
                    <span>Motivo de la baja *</span>
                    <textarea
                      value={motivo}
                      onChange={(e) => setMotivo(e.target.value)}
                      placeholder="Describe el motivo del retiro del activo"
                      rows={3}
                      required
                      disabled={enviandoBaja}
                    />
                  </label>

                  <label className="detalle-activo__campo-formulario">
                    <span>Fecha de baja *</span>
                    <input
                      type="date"
                      value={fechaBaja}
                      onChange={(e) => setFechaBaja(e.target.value)}
                      required
                      disabled={enviandoBaja}
                    />
                  </label>

                  <label className="detalle-activo__campo-formulario">
                    <span>Número de resolución</span>
                    <input
                      type="text"
                      value={numeroResolucion}
                      onChange={(e) => setNumeroResolucion(e.target.value)}
                      placeholder="Opcional"
                      disabled={enviandoBaja}
                    />
                  </label>
                </div>

                {errorBaja && (
                  <p className="detalle-activo__error-formulario" role="alert">
                    {errorBaja}
                  </p>
                )}

                <div className="detalle-activo__formulario-acciones">
                  <button
                    type="button"
                    className="detalle-activo__boton-cancelar"
                    onClick={cancelarBaja}
                    disabled={enviandoBaja}
                  >
                    Cancelar
                  </button>

                  <button
                    type="submit"
                    className="detalle-activo__boton-confirmar"
                    disabled={enviandoBaja}
                  >
                    <Save size={16} aria-hidden="true" />
                    {enviandoBaja ? "Registrando..." : "Confirmar baja"}
                  </button>
                </div>
              </form>
            )}

          <article className="detalle-activo__ficha">
            <header className="detalle-activo__cabecera">
              <div>
                <p className="detalle-activo__subtitulo">
                  Placa: {activo.placa ?? "-"} · Código de barras:{" "}
                  {activo.codBarras ?? "-"}
                </p>
                <h1>{activo.nombreInventario ?? "Activo sin nombre"}</h1>
              </div>

              <div className="detalle-activo__estados">
                <span className="estado">
                  Uso: {activo.estadoUso ?? "No especificado"}
                </span>
                <span className="estado">
                  Estado: {activo.estado ?? "No especificado"}
                </span>
              </div>
            </header>

            <h2>Información general e identificación</h2>
            <div className="detalle-activo__grid">
              <CampoDetalle icono={Hash} etiqueta="ID" valor={activo.id} />
              <CampoDetalle icono={Layers} etiqueta="Placa" valor={activo.placa} />
              <CampoDetalle
                icono={Barcode}
                etiqueta="Código de barras"
                valor={activo.codBarras}
              />
              <CampoDetalle icono={Hash} etiqueta="Serial" valor={activo.serial} />
              <CampoDetalle icono={Tag} etiqueta="Marca" valor={activo.marca} />
              <CampoDetalle
                icono={ShieldCheck}
                etiqueta="Estado de uso"
                valor={activo.estadoUso}
              />
              <CampoDetalle
                icono={ShieldCheck}
                etiqueta="Estado"
                valor={activo.estado}
              />
              <CampoDetalle
                icono={FileText}
                etiqueta="Descripción"
                valor={activo.descripcion}
              />
            </div>

            <h2>Fechas del activo</h2>
            <div className="detalle-activo__grid">
              <CampoDetalle
                icono={Calendar}
                etiqueta="Fecha de ingreso del bien"
                valor={formatearSoloFecha(activo.fechaIngresoBien)}
              />
              <CampoDetalle
                icono={Calendar}
                etiqueta="Fecha de entrada"
                valor={formatearSoloFecha(activo.fechaEntrada)}
              />
              <CampoDetalle
                icono={Calendar}
                etiqueta="Fecha de activación"
                valor={formatearSoloFecha(activo.fechaActivacion)}
              />
              <CampoDetalle
                icono={Calendar}
                etiqueta="Fecha"
                valor={formatearSoloFecha(activo.fecha)}
              />
            </div>

            <h2>Responsable, dependencia y tercero</h2>
            <div className="detalle-activo__grid">
              <CampoDetalle
                icono={User}
                etiqueta="Responsable actual"
                valor={activo.responsableActual}
              />
              <CampoDetalle
                icono={User}
                etiqueta="Usuario registrado (ID)"
                valor={activo.idUsuario}
              />
              <CampoDetalle
                icono={User}
                etiqueta="Nombre usuario registrado"
                valor={nombreUsuarioAsignado}
              />
              <CampoDetalle
                icono={User}
                etiqueta="Correo usuario registrado"
                valor={activo.usuario?.correoElectronico}
              />
              <CampoDetalle
                icono={User}
                etiqueta="Nombre tercero"
                valor={activo.nombreTercero}
              />
              <CampoDetalle
                icono={Tag}
                etiqueta="Tipo de tercero"
                valor={activo.terceroType}
              />
              <CampoDetalle
                icono={Building2}
                etiqueta="Dependencia (ID)"
                valor={activo.idDependencia}
              />
              <CampoDetalle
                icono={Building2}
                etiqueta="Nombre dependencia"
                valor={activo.dependencia?.nombreDependencia}
              />
              <CampoDetalle
                icono={Building2}
                etiqueta="Tipo dependencia"
                valor={activo.dependencia?.tipoDependencia}
              />
              <CampoDetalle
                icono={Hash}
                etiqueta="Código dependencia"
                valor={activo.dependencia?.codigoDependencia}
              />
              <CampoDetalle
                icono={Hash}
                etiqueta="Código tipo dependencia"
                valor={activo.dependencia?.codigoTipoDependencia}
              />
            </div>
          </article>

          <section className="detalle-activo__seccion">
            <h2>
              <History size={18} aria-hidden="true" /> Historial del activo (
              {activo.historialActivos?.length ?? 0})
            </h2>

            {!activo.historialActivos ||
            activo.historialActivos.length === 0 ? (
              <p className="detalle-activo__vacio">
                No hay eventos registrados en el historial.
              </p>
            ) : (
              <ul>
                {activo.historialActivos.map((item) => (
                  <li key={item.id}>
                    <strong>{item.tipoEvento}</strong> —{" "}
                    {formatearFecha(item.createdAt)}
                    {item.detalles && <p>{item.detalles}</p>}
                    {item.usuario && (
                      <small>
                        Registrado por: {item.usuario.nombre}{" "}
                        {item.usuario.apellido} (ID: {item.usuariosId})
                      </small>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="detalle-activo__seccion">
            <h2>
              <Wrench size={18} aria-hidden="true" /> Mantenimientos (
              {activo.mantenimientos?.length ?? 0})
            </h2>

            {!activo.mantenimientos ||
            activo.mantenimientos.length === 0 ? (
              <p className="detalle-activo__vacio">
                No hay mantenimientos registrados.
              </p>
            ) : (
              <ul>
                {activo.mantenimientos.map((mant) => (
                  <li key={mant.id}>
                    <strong>{mant.tipoMantenimiento}</strong> —{" "}
                    {formatearFecha(mant.createdAt)}
                    {mant.descripcion && <p>Descripción: {mant.descripcion}</p>}
                    {mant.diagnostico && <p>Diagnóstico: {mant.diagnostico}</p>}
                    {mant.repuestosUtilizados && (
                      <p>Repuestos utilizados: {mant.repuestosUtilizados}</p>
                    )}
                    {mant.tecnico && (
                      <small>
                        Técnico: {mant.tecnico.nombre} {mant.tecnico.apellido}{" "}
                        (ID: {mant.tecnicoId})
                      </small>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="detalle-activo__seccion">
            <h2>
              <ArchiveX size={18} aria-hidden="true" /> Retiros (
              {activo.retiros?.length ?? 0})
            </h2>

            {!activo.retiros || activo.retiros.length === 0 ? (
              <p className="detalle-activo__vacio">
                No hay retiros registrados.
              </p>
            ) : (
              <ul>
                {activo.retiros.map((ret) => (
                  <li key={ret.id}>
                    <strong>Motivo: {ret.motivo}</strong> — Fecha de baja:{" "}
                    {formatearSoloFecha(ret.fechaBaja)}
                    {ret.numeroResolucion && (
                      <p>Resolución N.º: {ret.numeroResolucion}</p>
                    )}
                    {ret.usuario && (
                      <small>
                        Registrado por: {ret.usuario.nombre}{" "}
                        {ret.usuario.apellido} (ID: {ret.usuariosId})
                      </small>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
