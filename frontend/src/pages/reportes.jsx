
import { useEffect, useState } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { api, descargarExcel } from "../api/client";
import "./reportes.css";

export default function Reportes() {
  const [dependencias, setDependencias] = useState([]);
  const [dependencia, setDependencia] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [descargando, setDescargando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let vigente = true;

    api("/api/dependencias")
      .then((respuesta) => {
        if (vigente) {
          setDependencias(respuesta.datos ?? []);
        }
      })
      .catch((e) => {
        if (vigente) {
          setError("No fue posible cargar las dependencias.");
        }
      });

    return () => {
      vigente = false;
    };
  }, []);

  const descargar = async () => {
    setDescargando(true);
    setError("");

    try {
      const params = new URLSearchParams();

      if (busqueda.trim()) {
        params.set("q", busqueda.trim());
      }

      if (dependencia) {
        params.set("dependencia", dependencia);
      }

      const query = params.toString();
      const ruta = `/api/reportes/activos${query ? `?${query}` : ""}`;

      await descargarExcel(ruta, "activos.xlsx");
    } catch (e) {
      setError(e.message || "No fue posible generar el reporte.");
    } finally {
      setDescargando(false);
    }
  };

  return (
    <div className="rep-pagina">
      <header className="rep-encabezado">
        <h1>Reportes</h1>
        <p>
          Exporta el inventario de activos a Excel con los filtros
          que necesites.
        </p>
      </header>

      <section className="rep-tarjeta">
        <div className="rep-titulo">
          <span className="rep-icono">
            <FileSpreadsheet size={22} />
          </span>

          <div>
            <h2>Inventario de activos</h2>
            <p>Sin filtros se exportan todos los activos.</p>
          </div>
        </div>

        <div className="rep-filtros">
          <label>
            Buscar
            <input
              type="text"
              placeholder="Placa, serial, marca, responsable..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </label>

          <label>
            Dependencia
            <select
              value={dependencia}
              onChange={(e) => setDependencia(e.target.value)}
            >
              <option value="">Todas</option>

              {dependencias.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nombreDependencia}
                </option>
              ))}
            </select>
          </label>
        </div>

        {error && (
          <p className="rep-error" role="alert">
            {error}
          </p>
        )}

        <button
          type="button"
          className="rep-boton"
          onClick={descargar}
          disabled={descargando}
        >
          <Download size={18} />
          {descargando ? "Generando..." : "Exportar a Excel"}
        </button>
      </section>
    </div>
  );
}
