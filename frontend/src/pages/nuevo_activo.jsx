
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Save, Loader2 } from "lucide-react";
import { api } from "../api/client";
import "./nuevo_activo.css";

const ESTADOS = ["BUENO", "REGULAR", "MALO", "DEFECTUOSO", "OBSOLETO", "INSERVIBLE"];
const TIPOS_TERCERO = ["JURIDICO", "ENTIDADES", "EMPLEADO", "NATURAL"];

const INICIAL = {
  nombreInventario: "",
  placa: "",
  codBarras: "",
  marca: "",
  serial: "",
  estadoUso: "",
  idDependencia: "",
  responsableActual: "",
  descripcion: "",
  nombreTercero: "",
  terceroType: "",
  fechaIngresoBien: "",
  fechaEntrada: "",
  fechaActivacion: "",
};

function Campo({ id, etiqueta, obligatorio, ayuda, children }) {
  return (
    <div className="nuevo__campo">
      <label htmlFor={id}>
        {etiqueta}
        {obligatorio && <span aria-hidden="true"> *</span>}
      </label>
      {children}
      {ayuda && <small>{ayuda}</small>}
    </div>
  );
}

function fechaParaInput(valor) {
  if (!valor) return "";
  return String(valor).slice(0, 10);
}

export default function NuevoActivo() {
  const navigate = useNavigate();
  const { id } = useParams();
  const editando = Boolean(id);

  const [datos, setDatos] = useState(INICIAL);
  const [dependencias, setDependencias] = useState([]);
  const [errorDependencias, setErrorDependencias] = useState(false);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [cargandoActivo, setCargandoActivo] = useState(editando);

  useEffect(() => {
    let vigente = true;

    api("/api/dependencias")
      .then((r) => {
        if (vigente) setDependencias(r.datos ?? []);
      })
      .catch(() => {
        if (vigente) setErrorDependencias(true);
      });

    return () => {
      vigente = false;
    };
  }, []);

  useEffect(() => {
    if (!editando) return;

    let vigente = true;

    async function cargarActivo() {
      setCargandoActivo(true);
      setError("");

      try {
        const respuesta = await api(`/api/activos/${id}`);
        const activo = respuesta.datos ?? respuesta;

        if (!vigente) return;

        setDatos({
          nombreInventario: activo.nombreInventario ?? "",
          placa: activo.placa ?? "",
          codBarras: activo.codBarras ?? "",
          marca: activo.marca ?? "",
          serial: activo.serial ?? "",
          estadoUso: activo.estadoUso ?? "",
          idDependencia: activo.idDependencia ? String(activo.idDependencia) : "",
          responsableActual: activo.responsableActual ?? "",
          descripcion: activo.descripcion ?? "",
          nombreTercero: activo.nombreTercero ?? "",
          terceroType: activo.terceroType ?? "",
          fechaIngresoBien: fechaParaInput(activo.fechaIngresoBien),
          fechaEntrada: fechaParaInput(activo.fechaEntrada),
          fechaActivacion: fechaParaInput(activo.fechaActivacion),
        });
      } catch (e) {
        if (vigente) {
          setError(e?.message || "No se pudo cargar el activo.");
        }
      } finally {
        if (vigente) setCargandoActivo(false);
      }
    }

    cargarActivo();

    return () => {
      vigente = false;
    };
  }, [id, editando]);

  function cambiar(evento) {
    const { name, value } = evento.target;
    setDatos((previos) => ({ ...previos, [name]: value }));
  }

  async function enviar(evento) {
    evento.preventDefault();
    setError("");
    setEnviando(true);

    const cuerpo = {};

    if (editando) {
      // PUT recibe todos los campos editables.
      cuerpo.nombreInventario = datos.nombreInventario.trim();
      cuerpo.placa = datos.placa.trim();
      cuerpo.codBarras = datos.codBarras.trim();
      cuerpo.marca = datos.marca.trim() || null;
      cuerpo.serial = datos.serial.trim() || null;
      cuerpo.estadoUso = datos.estadoUso || null;
      cuerpo.idDependencia = datos.idDependencia
        ? Number(datos.idDependencia)
        : null;
      cuerpo.responsableActual = datos.responsableActual.trim() || null;
      cuerpo.descripcion = datos.descripcion.trim() || null;
      cuerpo.nombreTercero = datos.nombreTercero.trim() || null;
      cuerpo.terceroType = datos.terceroType || null;
      cuerpo.fechaIngresoBien = datos.fechaIngresoBien || null;
      cuerpo.fechaEntrada = datos.fechaEntrada || null;
      cuerpo.fechaActivacion = datos.fechaActivacion || null;
    } else {
      // POST conserva el comportamiento actual: omite campos vacíos.
      for (const [campo, valor] of Object.entries(datos)) {
        const limpio = valor.trim();
        if (!limpio) continue;
        cuerpo[campo] = campo === "idDependencia" ? Number(limpio) : limpio;
      }
    }

    try {
      if (editando) {
        await api(`/api/activos/${id}`, {
          method: "PUT",
          body: cuerpo,
        });
        navigate(`/activos/${id}`, { replace: true });
      } else {
        const creado = await api("/api/activos", {
          method: "POST",
          body: cuerpo,
        });
        navigate(`/activos/${creado.id}`, { replace: true });
      }
    } catch (e) {
      if (e.status === 409) setError(e.message);
      else if (e.status === 403) setError("No tienes permisos para realizar esta operación.");
      else if (e.status === 400) setError(e.message || "Revisa los datos ingresados.");
      else if (e.status === 404) setError("El activo que intentas editar no existe.");
      else setError(editando
        ? "No se pudo actualizar el activo. Intenta de nuevo."
        : "No se pudo registrar el activo. Intenta de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  if (cargandoActivo) {
    return (
      <section className="nuevo">
        <p>Cargando información del activo...</p>
      </section>
    );
  }

  return (
    <section className="nuevo" aria-label={editando ? "Editar activo" : "Registrar activo"}>
      <Link to={editando ? `/activos/${id}` : "/activos"} className="nuevo__volver">
        <ArrowLeft size={18} aria-hidden="true" />
        {editando ? "Volver al detalle" : "Volver a activos"}
      </Link>

      <form className="nuevo__formulario" onSubmit={enviar}>
        <header>
          <h1>{editando ? "Editar activo" : "Registrar activo"}</h1>
          <p>Los campos marcados con * son obligatorios.</p>
        </header>

        <div className="nuevo__rejilla">
          <Campo id="nombreInventario" etiqueta="Nombre del equipo" obligatorio>
            <input
              id="nombreInventario"
              name="nombreInventario"
              value={datos.nombreInventario}
              onChange={cambiar}
              required
              maxLength={150}
              placeholder="Ej: COMPUTADOR PORTATIL"
              autoFocus
            />
          </Campo>

          <Campo id="placa" etiqueta="Placa" obligatorio ayuda="Código de inventario pegado en el equipo.">
            <input id="placa" name="placa" value={datos.placa} onChange={cambiar} required maxLength={100} />
          </Campo>

          <Campo id="codBarras" etiqueta="Código de barras" obligatorio>
            <input id="codBarras" name="codBarras" value={datos.codBarras} onChange={cambiar} required maxLength={100} />
          </Campo>

          <Campo id="marca" etiqueta="Marca">
            <input id="marca" name="marca" value={datos.marca} onChange={cambiar} maxLength={150} />
          </Campo>

          <Campo id="serial" etiqueta="Serial">
            <input id="serial" name="serial" value={datos.serial} onChange={cambiar} maxLength={150} />
          </Campo>

          <Campo id="estadoUso" etiqueta="Estado de uso">
            <select id="estadoUso" name="estadoUso" value={datos.estadoUso} onChange={cambiar}>
              <option value="">Sin definir</option>
              {ESTADOS.map((e) => <option key={e} value={e}>{e}</option>)}
            </select>
          </Campo>

          <Campo
            id="idDependencia"
            etiqueta="Dependencia"
            ayuda={errorDependencias
              ? "No se pudo cargar la lista. Puedes guardar sin dependencia."
              : undefined}
          >
            <select id="idDependencia" name="idDependencia" value={datos.idDependencia} onChange={cambiar}>
              <option value="">Sin asignar</option>
              {dependencias.map((d) => (
                <option key={d.id} value={d.id}>{d.nombreDependencia}</option>
              ))}
            </select>
          </Campo>

          <Campo id="responsableActual" etiqueta="Responsable actual">
            <input
              id="responsableActual"
              name="responsableActual"
              value={datos.responsableActual}
              onChange={cambiar}
              maxLength={150}
            />
          </Campo>

          <Campo id="nombreTercero" etiqueta="Nombre del tercero (proveedor)">
            <input
              id="nombreTercero"
              name="nombreTercero"
              value={datos.nombreTercero}
              onChange={cambiar}
              maxLength={200}
            />
          </Campo>

          <Campo id="terceroType" etiqueta="Tipo de tercero">
            <select id="terceroType" name="terceroType" value={datos.terceroType} onChange={cambiar}>
              <option value="">Sin definir</option>
              {TIPOS_TERCERO.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </Campo>

          <Campo id="fechaIngresoBien" etiqueta="Fecha de ingreso del bien">
            <input
              id="fechaIngresoBien"
              name="fechaIngresoBien"
              type="date"
              value={datos.fechaIngresoBien}
              onChange={cambiar}
            />
          </Campo>

          <Campo id="fechaEntrada" etiqueta="Fecha de entrada">
            <input
              id="fechaEntrada"
              name="fechaEntrada"
              type="date"
              value={datos.fechaEntrada}
              onChange={cambiar}
            />
          </Campo>

          <Campo id="fechaActivacion" etiqueta="Fecha de activación">
            <input
              id="fechaActivacion"
              name="fechaActivacion"
              type="date"
              value={datos.fechaActivacion}
              onChange={cambiar}
            />
          </Campo>
        </div>

        <Campo id="descripcion" etiqueta="Descripción" ayuda="Modelo, color, características, observaciones.">
          <textarea
            id="descripcion"
            name="descripcion"
            value={datos.descripcion}
            onChange={cambiar}
            rows={4}
            maxLength={2000}
          />
        </Campo>

        {error && <p className="nuevo__error" role="alert">{error}</p>}

        <div className="nuevo__acciones">
          <Link to={editando ? `/activos/${id}` : "/activos"} className="nuevo__cancelar">
            Cancelar
          </Link>
          <button type="submit" className="nuevo__guardar" disabled={enviando}>
            {enviando
              ? <><Loader2 size={18} className="nuevo__giro" aria-hidden="true" /> Guardando...</>
              : <><Save size={18} aria-hidden="true" /> {editando ? "Guardar cambios" : "Registrar activo"}</>}
          </button>
        </div>
      </form>
    </section>
  );
}
