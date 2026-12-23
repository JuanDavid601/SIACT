
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck,
  Laptop,
  Monitor,
  Search,
  CirclePlus,
  FileChartColumn,
  Settings,
  ChevronRight,
  ChartColumn,
  CheckCircle2,
  Archive,
  TrendingUp,
  Building2,
  Package,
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
  BAJA: "#dc3545",
  AXI_DEP: "#64748b",
};

const COLOR_DEFECTO = "#adb5bd";

const NOMBRES_CATEGORIAS = {
  portatiles: "Portátiles",
  escritorio: "Computadores de escritorio",
  monitores: "Monitores",
  impresoras: "Impresoras y escáneres",
  telefonia: "Telefonía",
  redes: "Equipos de red",
  servidores: "Servidores",
  tabletas: "Tabletas",
  camaras: "Cámaras",
  proyectores: "Proyectores",
  perifericos: "Periféricos",
  almacenamiento: "Almacenamiento",
  otros: "Otros",
};

const GESTION = ["ADMINISTRADOR", "SUPER_ADMINISTRADOR"];

const ACCESOS = [
  { ruta: "/activos", texto: "Buscar Activos", icono: Search, roles: null },
  {
    ruta: "/activos/nuevo",
    texto: "Registrar Activo",
    icono: CirclePlus,
    roles: GESTION,
  },
  {
    ruta: "/reportes",
    texto: "Generar Reportes",
    icono: FileChartColumn,
    roles: GESTION,
  },
  {
    ruta: "/usuarios",
    texto: "Administrar",
    icono: Settings,
    roles: ["SUPER_ADMINISTRADOR"],
  },
];

const entero = (n) => (n ?? 0).toLocaleString("es-CO");

const porcentaje = (n, total) =>
  total
    ? ((n / total) * 100).toLocaleString("es-CO", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })
    : "0,0";

function construirDegradado(estados, total) {
  if (!total) return "conic-gradient(#e9ecea 0deg 360deg)";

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
      <h3>
        <span
          className="dash__punto"
          style={{ borderColor: color }}
          aria-hidden="true"
        />
        {estado?.estadoUso ?? "—"}
      </h3>

      <p className="dash__cifra">{entero(cantidad)}</p>
      <p className="dash__pct">{porcentaje(cantidad, total)} %</p>

      <div className="dash__barra" role="presentation">
        <div style={{ width: `${pct}%`, background: color }} />
      </div>
    </article>
  );
}

function GraficaBarras({
  items,
  nombre,
  color = "#00532b",
  total,
  limite = 8,
}) {
  const visibles = (items ?? []).slice(0, limite);
  const maximo = Math.max(...visibles.map((item) => item.cantidad), 0);

  if (!visibles.length) {
    return <p className="dash__vacio">No hay información disponible.</p>;
  }

  return (
    <div className="dash__lista-barras">
      {visibles.map((item, index) => {
        const valor = item.cantidad ?? 0;
        const ancho = maximo ? (valor / maximo) * 100 : 0;
        const etiqueta = nombre(item);

        return (
          <div className="dash__barra-item" key={`${etiqueta}-${index}`}>
            <div className="dash__barra-info">
              <span title={etiqueta}>{etiqueta}</span>
              <strong>{entero(valor)}</strong>
            </div>

            <div
              className="dash__barra-fondo"
              role="presentation"
              aria-label={`${etiqueta}: ${entero(valor)} activos`}
            >
              <div
                className="dash__barra-valor"
                style={{ width: `${ancho}%`, background: color }}
              />
            </div>

            {total !== undefined && (
              <span className="dash__barra-pct">
                {porcentaje(valor, total)} % del inventario
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function formatearMes(periodo) {
  const fecha = new Date(`${periodo}-01T00:00:00Z`);

  if (Number.isNaN(fecha.getTime())) return periodo;

  return new Intl.DateTimeFormat("es-CO", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  }).format(fecha);
}

function GraficaIngresos({ datos }) {
  const meses = (datos ?? []).slice(-12);
  const maximo = Math.max(...meses.map((m) => m.cantidad), 0);

  if (!meses.length) {
    return <p className="dash__vacio">No hay fechas de ingreso registradas.</p>;
  }

  return (
    <div className="dash__ingresos">
      <div className="dash__columnas">
        {meses.map((mes) => {
          const altura = maximo ? (mes.cantidad / maximo) * 100 : 0;

          return (
            <div
              className="dash__columna"
              key={mes.periodo}
              title={`${formatearMes(mes.periodo)}: ${entero(mes.cantidad)} ingresos`}
            >
              <span className="dash__columna-valor">
                {entero(mes.cantidad)}
              </span>
              <div className="dash__columna-fondo">
                <div
                  className="dash__columna-barra"
                  style={{ height: `${altura}%` }}
                />
              </div>
              <span className="dash__columna-mes">
                {formatearMes(mes.periodo)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { usuario } = useAuth();
  const [resumen, setResumen] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let activo = true;

    api("/api/activos/resumen")
      .then((datos) => {
        if (activo) setResumen(datos);
      })
      .catch(() => {
        if (activo) setError("No se pudo cargar el resumen de activos.");
      });

    return () => {
      activo = false;
    };
  }, []);

  const accesos = ACCESOS.filter(
    (a) => !a.roles || a.roles.includes(usuario?.rol),
  );

  const total = resumen?.totalActivos ?? 0;
  const estados = resumen?.porEstadoUso ?? [];

  const estadosOrdenados = [...estados].sort(
    (a, b) => b.cantidad - a.cantidad,
  );

  const buscarEstadoUso = (nombre) =>
    estados.find((e) => e.estadoUso === nombre);

  return (
    <div className="dash">
      <section className="dash__banner">
        <div className="dash__banner-icono">
          <Laptop size={56} aria-hidden="true" />
          <ShieldCheck
            size={22}
            className="dash__escudo"
            aria-hidden="true"
          />
        </div>

        <div>
          <h2>Sistema de Inventario de Activos Tecnológicos</h2>
          <p>
            Consulta, administra y da seguimiento a los activos tecnológicos
            de la Gobernación de Risaralda.
          </p>
        </div>
      </section>

      {error && (
        <p className="dash__error" role="alert">
          {error}
        </p>
      )}

      {!resumen && !error && (
        <p aria-live="polite">Cargando resumen...</p>
      )}

      {resumen && (
        <>
          <section className="dash__indicadores" aria-label="Indicadores generales">
            <article className="dash__indicador dash__indicador--total">
              <div className="dash__indicador-icono">
                <Monitor size={23} aria-hidden="true" />
              </div>
              <div>
                <span>Inventario total</span>
                <strong>{entero(total)}</strong>
                <small>Todos los registros</small>
              </div>
            </article>

            <article className="dash__indicador dash__indicador--vigente">
              <div className="dash__indicador-icono">
                <CheckCircle2 size={23} aria-hidden="true" />
              </div>
              <div>
                <span>Activos vigentes</span>
                <strong>{entero(resumen.activosVigentes)}</strong>
                <small>No dados de baja</small>
              </div>
            </article>

            <article className="dash__indicador dash__indicador--baja">
              <div className="dash__indicador-icono">
                <Archive size={23} aria-hidden="true" />
              </div>
              <div>
                <span>Activos dados de baja</span>
                <strong>{entero(resumen.totalBajas)}</strong>
                <small>Registros retirados</small>
              </div>
            </article>
          </section>

          <section className="dash__tarjetas" aria-label="Estado de uso">
            <TarjetaEstado
              estado={buscarEstadoUso("BUENO")}
              total={total}
              color={COLORES.BUENO}
            />
            <TarjetaEstado
              estado={buscarEstadoUso("REGULAR")}
              total={total}
              color={COLORES.REGULAR}
            />
            <TarjetaEstado
              estado={buscarEstadoUso("MALO")}
              total={total}
              color={COLORES.MALO}
            />
            <TarjetaEstado
              estado={buscarEstadoUso("OBSOLETO")}
              total={total}
              color={COLORES.OBSOLETO}
            />
          </section>

          <div className="dash__fila dash__fila--principal">
            <section className="dash__panel">
              <h3 className="dash__titulo">
                <ChartColumn size={18} aria-hidden="true" />
                Distribución por estado de uso
              </h3>

              <div className="dash__grafico">
                <div
                  className="dash__torta"
                  style={{
                    background: construirDegradado(estadosOrdenados, total),
                  }}
                  role="img"
                  aria-label={`Distribución: ${estadosOrdenados
                    .map(
                      (e) =>
                        `${e.estadoUso}: ${porcentaje(e.cantidad, total)} %`,
                    )
                    .join(", ")}`}
                />

                <table className="dash__leyenda">
                  <tbody>
                    {estadosOrdenados.map((e) => (
                      <tr key={e.estadoUso}>
                        <td>
                          <span
                            className="dash__cuadro"
                            style={{
                              background:
                                COLORES[e.estadoUso] ?? COLOR_DEFECTO,
                            }}
                            aria-hidden="true"
                          />
                          {e.estadoUso}
                        </td>
                        <td>{entero(e.cantidad)}</td>
                        <td>{porcentaje(e.cantidad, total)} %</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="dash__panel">
              <h3 className="dash__titulo">
                <Package size={18} aria-hidden="true" />
                Estado administrativo
              </h3>

              <GraficaBarras
                items={resumen.porEstado}
                nombre={(item) => item.estado}
                color="#64748b"
                total={total}
                limite={8}
              />
            </section>
          </div>

          <div className="dash__fila">
            <section className="dash__panel">
              <h3 className="dash__titulo">
                <Building2 size={18} aria-hidden="true" />
                Activos por dependencia
              </h3>

              <GraficaBarras
                items={resumen.porDependencia}
                nombre={(item) => item.nombreDependencia}
                color="#00532b"
                total={total}
                limite={8}
              />
            </section>

            <section className="dash__panel">
              <h3 className="dash__titulo">
                <Laptop size={18} aria-hidden="true" />
                Inventario por categoría
              </h3>

              <GraficaBarras
                items={resumen.porCategoria}
                nombre={(item) =>
                  NOMBRES_CATEGORIAS[item.categoria] ?? item.categoria
                }
                color="#1971c2"
                total={total}
                limite={8}
              />
            </section>
          </div>

          <section className="dash__panel">
            <h3 className="dash__titulo">
              <TrendingUp size={18} aria-hidden="true" />
              Evolución de ingresos de activos
              <span className="dash__subtitulo">(últimos 12 meses disponibles)</span>
            </h3>

            <GraficaIngresos datos={resumen.porMesIngreso} />
          </section>

          <section className="dash__panel">
            <h3 className="dash__titulo">
              <Settings size={18} aria-hidden="true" />
              Accesos rápidos
            </h3>

            <div className="dash__accesos">
              {accesos.map(({ ruta, texto, icono: Icono }) => (
                <Link
                  key={ruta}
                  to={ruta}
                  className="dash__acceso"
                >
                  <Icono size={22} aria-hidden="true" />
                  <span>{texto}</span>
                  <ChevronRight size={16} aria-hidden="true" />
                </Link>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
