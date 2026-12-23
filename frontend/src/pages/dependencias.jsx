import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Landmark, Search } from "lucide-react";
import { api } from "../api/client";
import "./Dependencias.css";

export default function Dependencias() {
  const [dependencias, setDependencias] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let vigente = true;

    async function cargar() {
      try {
        // api() ya envía el token y devuelve el JSON parseado
        const respuesta = await api("/api/dependencias");
        if (vigente) setDependencias(respuesta.datos ?? []);
      } catch {
        if (vigente) setError("No se pudieron cargar las dependencias.");
      } finally {
        if (vigente) setCargando(false);
      }
    }

    cargar();
    return () => { vigente = false; };
  }, []);

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return q
      ? dependencias.filter((d) => d.nombreDependencia.toLowerCase().includes(q))
      : dependencias;
  }, [dependencias, busqueda]);

  const totalActivos = useMemo(
    () => dependencias.reduce((suma, d) => suma + d.totalActivos, 0),
    [dependencias]
  );

  if (cargando) return <p className="dep-estado">Cargando dependencias...</p>;
  if (error) return <p className="dep-estado dep-error">{error}</p>;

  return (
    <div className="dep-pagina">
      <header className="dep-encabezado">
        <div>
          <h1>Dependencias</h1>
          <p>
            {dependencias.length} dependencias ·{" "}
            {totalActivos.toLocaleString("es-CO")} activos
          </p>
        </div>
        <label className="dep-buscador">
          <Search size={18} />
          <input
            type="text"
            placeholder="Buscar dependencia..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </label>
      </header>

      <div className="dep-grid">
        {filtradas.map((d) => (
          <button
            key={d.id}
            className="dep-tarjeta"
            onClick={() => navigate(`/activos?${new URLSearchParams({ dependencia: d.id, nombre: d.nombreDependencia })}`)}
          >
            <span className="dep-icono">
              <Landmark size={20} />
            </span>
            <span className="dep-nombre">{d.nombreDependencia}</span>
            {d.tipoDependencia && (
              <span className="dep-tipo">{d.tipoDependencia}</span>
            )}
            <span className="dep-total">
              {d.totalActivos.toLocaleString("es-CO")} activos
            </span>
          </button>
        ))}
        {filtradas.length === 0 && (
          <p className="dep-estado">No hay dependencias que coincidan.</p>
        )}
      </div>
    </div>
  );
}