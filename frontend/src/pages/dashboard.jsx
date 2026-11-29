import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck, Laptop, Monitor, Search, CirclePlus, FileChartColumn, Settings,
  ChevronRight, ChartColumn,
} from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/auth.context";
import "./dashboard.css";

const COLORES = {
  BUENO: "#1b6b34",
  Desconocido: "#8a96a3",
  OBSOLETO: "#f0a500",
  MALO: "#e03131",
  REGULAR: "#84cc16",
  DEFECTUOSO: "#1971c2",
  INSERVIBLE: "#7048e8",
};
const COLOR_DEFECTO = "#adb5bd";

const GESTION = ["ADMINISTRADOR", "SUPER_ADMINISTRADOR"];
const ACCESOS = [
  { ruta: "/activos", texto: "Buscar Activos", icono: Search, roles: null },
  { ruta: "/activos/nuevo", texto: "Registrar Activo", icono: CirclePlus, roles: GESTION },
  { ruta: "/reportes", texto: "Generar Reportes", icono: FileChartColumn, roles: GESTION },
  { ruta: "/usuarios", texto: "Administrar", icono: Settings, roles: ["SUPER_ADMINISTRADOR"] },
];

const entero = (n) => n.toLocaleString("es-CO");
const porcentaje = (n, total) =>
  total ? ((n / total) * 100).toLocaleString("es-CO", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : "0,0";

// Construye el degradado cónico: cada estado ocupa un tramo proporcional de 360°
function construirDegradado(estados, total) {
  let acumulado = 0;
  const tramos = estados.map((e) => {
    const inicio = (acumulado / total) * 360;
    acumulado += e.cantidad;
    const fin = (acumulado / total) * 360;
    const color = COLORES[e.estadoUso] ?? COLOR_DEFECTO;
    return `${color} ${inicio}deg ${fin}deg`;
  });
  return `conic-gradient(${tramos.join(", ")})`;
}

function TarjetaEstado({ estado, total, color }) {
  const cantidad = estado?.cantidad ?? 0;
  const pct = total ? (cantidad / total) * 100 : 0;
  return (
    <article className="dash__tarjeta">
      <h3><span className="dash__punto" style={{ borderColor: color }} aria-hidden="true" />{estado?.estadoUso ?? "—"}</h3>
      <p className="dash__cifra">{entero(cantidad)}</p>
      <p className="dash__pct">{porcentaje(cantidad, total)} %</p>
      <div className="dash__barra" role="presentation">
        <div style={{ width: `${pct}%`, background: color }} />
      </div>
    </article>
  );
}

export default function Dashboard() {
  const { usuario } = useAuth();
  const [resumen, setResumen] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let activo = true;
    api("/api/activos/resumen")
      .then((datos) => activo && setResumen(datos))
      .catch(() => activo && setError("No se pudo cargar el resumen de activos."));
    return () => { activo = false; };
  }, []);

  const accesos = ACCESOS.filter((a) => !a.roles || a.roles.includes(usuario.rol));

  const total = resumen?.totalActivos ?? 0;
  const estados = resumen ? [...resumen.porEstadoUso].sort((a, b) => b.cantidad - a.cantidad) : [];
  const buscar = (nombre) => estados.find((e) => e.estadoUso === nombre);

  return (
    <div className="dash">
      <section className="dash__banner">
        <div className="dash__banner-icono"><Laptop size={56} aria-hidden="true" /><ShieldCheck size={22} className="dash__escudo" aria-hidden="true" /></div>
        <div>
          <h2>Sistema de Inventario de Activos Tecnológicos</h2>
          <p>Consulta, administra y da seguimiento a los activos tecnológicos de la Gobernación de Risaralda.</p>
        </div>
      </section>

      {error && <p className="dash__error" role="alert">{error}</p>}
      {!resumen && !error && <p aria-live="polite">Cargando resumen...</p>}

      {resumen && (
        <>
          <section className="dash__tarjetas" aria-label="Resumen de activos">
            <article className="dash__tarjeta dash__tarjeta--total">
              <Monitor size={28} aria-hidden="true" />
              <div>
                <h3>INVENTARIO TECNOLÓGICO</h3>
                <p className="dash__cifra dash__cifra--grande">{entero(total)}</p>
                <p className="dash__pct">Total de activos registrados</p>
              </div>
            </article>
            <TarjetaEstado estado={buscar("BUENO")} total={total} color={COLORES.BUENO} />
            <TarjetaEstado estado={buscar("OBSOLETO")} total={total} color={COLORES.OBSOLETO} />
            <TarjetaEstado estado={buscar("MALO")} total={total} color={COLORES.MALO} />
            <TarjetaEstado estado={buscar("Desconocido")} total={total} color={COLORES.Desconocido} />
          </section>

          <div className="dash__fila">
            <section className="dash__panel">
              <h3 className="dash__titulo"><ChartColumn size={18} aria-hidden="true" /> Distribución por Estado de Uso</h3>
              <div className="dash__grafico">
                <div
                  className="dash__torta"
                  style={{ background: construirDegradado(estados, total) }}
                  role="img"
                  aria-label={`Gráfico circular: ${estados.map((e) => `${e.estadoUso} ${porcentaje(e.cantidad, total)} %`).join(", ")}`}
                />
                <table className="dash__leyenda">
                  <tbody>
                    {estados.map((e) => (
                      <tr key={e.estadoUso}>
                        <td><span className="dash__cuadro" style={{ background: COLORES[e.estadoUso] ?? COLOR_DEFECTO }} aria-hidden="true" />{e.estadoUso}</td>
                        <td>{entero(e.cantidad)}</td>
                        <td>{porcentaje(e.cantidad, total)} %</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="dash__panel">
              <h3 className="dash__titulo"><Settings size={18} aria-hidden="true" /> Accesos rápidos</h3>
              <div className="dash__accesos">
                {accesos.map(({ ruta, texto, icono: Icono }) => (
                  <Link key={ruta} to={ruta} className="dash__acceso">
                    <Icono size={22} aria-hidden="true" />
                    <span>{texto}</span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}