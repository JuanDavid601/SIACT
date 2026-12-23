import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams, useLocation } from "react-router-dom"; // NUEVO: useSearchParams
import {
  Search, X, ChevronLeft, ChevronRight, RefreshCw,
  Barcode, Tag, Hash, Building2, Clock, User, LayoutGrid,
  Laptop, Monitor, Printer, Phone, Wifi,
  Server, Cpu, Tablet, Camera, Projector, Keyboard,
  HardDrive, Package, Plus
} from "lucide-react";
import { api } from "../api/client";
import "./activos.css";
import {useAuth} from "../context/auth.context";

/* ------------------------------------------------------------------ */
/* Configuración                                                       */
/* ------------------------------------------------------------------ */

const LIMITE = 9;               // 3 columnas x 3 filas
const MAX_HISTORIAL = 10;
const TODAS = "todas";



const CATEGORIAS = [
  { id: "portatiles", nombre: "Portátiles", icono: Laptop,
    palabras: ["PORTATIL", "LAPTOP", "NOTEBOOK"] },
  { id: "escritorio", nombre: "Equipos de escritorio", icono: Cpu, generica: true,
    palabras: ["COMPUTADOR", "TORRE", "ESCRITORIO", "CPU"] },
  { id: "monitores", nombre: "Monitores", icono: Monitor,
    palabras: ["MONITOR", "PANTALLA"] },
  { id: "impresoras", nombre: "Impresoras", icono: Printer,
    palabras: ["IMPRESORA", "ESCANER", "SCANNER"] },
  { id: "telefonia", nombre: "Telefonía", icono: Phone,
    palabras: ["TELEFONO", "CELULAR", "SMARTPHONE", "FAX"] },
  { id: "redes", nombre: "Redes", icono: Wifi,
    palabras: ["SWITCH", "ROUTER", "ACCESS POINT", "WIFI"] },
  { id: "servidores", nombre: "Servidores", icono: Server,
    palabras: ["SERVIDOR", "SERVER", "RACK"] },
  { id: "tabletas", nombre: "Tabletas", icono: Tablet,
    palabras: ["TABLET"] },
  { id: "camaras", nombre: "Cámaras", icono: Camera,
    palabras: ["CAMARA"] },
  { id: "proyectores", nombre: "Proyectores", icono: Projector,
    palabras: ["PROYECTOR", "VIDEOBEAM", "PANTALLA DE PROYECCION"] },
  { id: "perifericos", nombre: "Periféricos", icono: Keyboard,
    palabras: ["TECLADO", "MOUSE"] },
  { id: "almacenamiento", nombre: "Almacenamiento", icono: HardDrive,
    palabras: ["DISCO", "ALMACENAMIENTO"] },
];

// Lo que no coincide con ninguna palabra. No tiene palabras propias.
const OTROS = { id: "otros", nombre: "Otros", icono: Package, palabras: [] };

const TODAS_LAS_CATEGORIAS = [...CATEGORIAS, OTROS];

// Orden en que se evalúa la clasificación (las genéricas al final).
const ORDEN_CLASIFICACION = [...CATEGORIAS].sort(
  (a, b) => Number(!!a.generica) - Number(!!b.generica)
);

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

function normalizar(texto = "") {
  return texto.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
}

// Clasifica un activo usando campos que ya existen. El nombre manda;
// la descripción solo se consulta si el nombre no dio resultado.
function clasificar(activo) {
  const texto = normalizar(activo.nombreInventario ?? "");
  if (!texto) return OTROS;
  return ORDEN_CLASIFICACION.find(c =>
    c.palabras.some(p => texto.includes(p))
  ) ?? OTROS;
}

function tiempoRelativo(marca) {
  if (!marca) return "";
  const minutos = Math.floor((Date.now() - marca) / 60000);
  if (minutos < 1) return "Hace un momento";
  if (minutos < 60) return `Hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `Hace ${horas} h`;
  return new Date(marca).toLocaleDateString("es-CO");
}

function leerHistorial(clave) {
  try {
    const guardado = JSON.parse(localStorage.getItem(clave) || "[]");
    return Array.isArray(guardado) ? guardado : [];
  } catch {
    return [];
  }
}

/* ------------------------------------------------------------------ */
/* Componentes                                                         */
/* ------------------------------------------------------------------ */

function Dato({ icono: Icono, etiqueta, valor }) {
  return (
    <div className="activos__dato">
      <Icono size={15} aria-hidden="true" />
      <span>
        <span className="activos__dato-etiqueta">{etiqueta}:</span> {valor}
      </span>
    </div>
  );
}

function TarjetaActivo({ activo, onConsultar }) {
  const Icono = clasificar(activo).icono;
  const estado = activo.estadoUso ?? "Desconocido";
  const claseEstado = normalizar(estado).toLowerCase().replace(/\s+/g, "-");
  const dependencia = activo.dependencia?.nombreDependencia;
  const {search} = useLocation();

  return (
    <li>
      <Link
        to={`/activos/${activo.id}`}
        state= {{ volver: `/activos${search}`}}
        className="activos__tarjeta"
        onClick={() => onConsultar(activo)}      
      >
        <div className="activos__tarjeta-cabecera">
          <span className="activos__icono">
            <Icono size={27} aria-hidden="true" />
          </span>
          <span className={`estado estado--${claseEstado}`}>{estado}</span>
        </div>

        <h3 className="activos__nombre">
          {activo.nombreInventario ?? "Sin nombre"}
        </h3>

        <p className="activos__placa">Placa: {activo.placa ?? "-"}</p>

        <div className="activos__datos">
          <Dato icono={Barcode} etiqueta="Código" valor={activo.codBarras ?? "-"} />
          {activo.marca && <Dato icono={Tag} etiqueta="Marca" valor={activo.marca} />}
          {activo.serial && <Dato icono={Hash} etiqueta="Serial" valor={activo.serial} />}
          {dependencia && <Dato icono={Building2} etiqueta="Dependencia" valor={dependencia} />}
          {activo.responsableActual && (
            <Dato icono={User} etiqueta="Responsable" valor={activo.responsableActual} />
          )}
        </div>

        <ChevronRight className="activos__flecha" size={19} aria-hidden="true" />
      </Link>
    </li>
  );
}

function Categorias({ seleccionada, onSeleccionar }) {
  return (
    <nav className="activos__categorias" aria-label="Categorías de activos">
      <button
        type="button"
        className={`activos__categoria ${seleccionada === TODAS ? "activos__categoria--activa" : ""}`}
        aria-pressed={seleccionada === TODAS}
        onClick={() => onSeleccionar(TODAS)}
      >
        <LayoutGrid size={18} aria-hidden="true" />
        <span>Todos</span>
      </button>

      {TODAS_LAS_CATEGORIAS.map(({ id, nombre, icono: Icono }) => (
        <button
          key={id}
          type="button"
          className={`activos__categoria ${seleccionada === id ? "activos__categoria--activa" : ""}`}
          aria-pressed={seleccionada === id}
          onClick={() => onSeleccionar(id)}
        >
          <Icono size={18} aria-hidden="true" />
          <span>{nombre}</span>
        </button>
      ))}
    </nav>
  );
}

function PanelHistorial({ historial }) {
  return (
    <aside className="activos__historial" aria-label="Historial de activos consultados">
      <div className="activos__historial-titulo">
        <Clock size={19} aria-hidden="true" />
        <h2>Historial de activos consultados</h2>
      </div>

      {historial.length === 0 ? (
        <div className="activos__historial-vacio">
          <Clock size={30} aria-hidden="true" />
          <p>Aún no has consultado activos</p>
          <span>Los activos que abras aparecerán aquí.</span>
        </div>
      ) : (
        <ul>
          {historial.map(registro => {
            const categoria =
              TODAS_LAS_CATEGORIAS.find(c => c.id === registro.categoriaId) ??
              clasificar(registro);
            const Icono = categoria.icono;
            const hace = tiempoRelativo(registro.consultadoEn);

            return (
              <li key={registro.id}>
                <Link to={`/activos/${registro.id}`}>
                  <span className="activos__historial-icono">
                    <Icono size={20} aria-hidden="true" />
                  </span>
                  <span className="activos__historial-info">
                    <strong>{registro.nombreInventario || "Sin nombre"}</strong>
                    <small>
                      Placa: {registro.placa || "-"}
                      {registro.marca ? ` · ${registro.marca}` : ""}
                    </small>
                    {hace && <small className="activos__historial-hora">{hace}</small>}
                  </span>
                  <ChevronRight size={17} aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/* Página                                                              */
/* ------------------------------------------------------------------ */

export default function Activos() {
  const {usuario} = useAuth();
  const claveHistorial = `siact-historial-${usuario?.id}`;

  // NUEVO: la dependencia viene en la URL (?dependencia=ID) desde la pantalla Dependencias
  const [searchParams, setSearchParams] = useSearchParams();
  const dependenciaId = searchParams.get("dependencia") ?? "";

     // lo que se escribe
  const termino = searchParams.get("q") ?? "";     
  const categoriaId = searchParams.get("categoria") ?? TODAS;
  const pagina = Number(searchParams.get("pagina") || 1); 
  const [busqueda, setBusqueda] = useState(termino);

  function actualizarURL(cambios) {
    const p = new URLSearchParams(searchParams);
    Object.entries(cambios).forEach(([key, value]) => value ? p.set(key, value) : p.delete(key));
    setSearchParams(p, {replace: true});
  }

  const [intento, setIntento] = useState(0);

  const [activos, setActivos] = useState([]);
  const [paginacion, setPaginacion] = useState(null);
  const [historial, setHistorial] = useState(() => leerHistorial(claveHistorial));

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const seccionRef = useRef(null);


  // Búsqueda con debounce: espera 400 ms sin escribir antes de consultar.
  useEffect(() => {
    const temporizador = setTimeout(() => {
      const nuevo = busqueda.trim();
      if (nuevo !== termino) actualizarURL({ q: nuevo, pagina: null });    
    }, 400);
    return () => clearTimeout(temporizador); 
    },  [busqueda, searchParams]);

    function seleccionarCategoria(id) {
      actualizarURL({ categoria: id === TODAS ? null : id, pagina: null });
    }

    function quitarDependencia() {
      actualizarURL({ dependencia: null, pagina: null });
    }

    function cambiarPagina(nueva) {
      actualizarURL({ pagina: nueva });
      seccionRef.current.scrollIntoView({ block: "start" });
    }

useEffect(() => {
  let vigente = true;

  async function cargarActivos() {
    setCargando(true);
    setError("");

    try {
      const params = new URLSearchParams({ page: pagina, limit: LIMITE });
      if (termino) params.set("q", termino);
      if (categoriaId !== TODAS) params.set("categoria", categoriaId);
      if (dependenciaId) params.set("dependencia", dependenciaId); // NUEVO

      const respuesta = await api(`/api/activos?${params}`);
      if (!vigente) return;

      setActivos(respuesta.datos);
      setPaginacion(respuesta.paginacion);
    } catch {
      if (vigente) setError("No se pudieron cargar los activos.");
    } finally {
      if (vigente) setCargando(false);
    }
  }

  cargarActivos();
  return () => { vigente = false; };
}, [pagina, termino, categoriaId, dependenciaId, intento]); // NUEVO: dependenciaId

  // Persistir el historial (fuera del updater de estado, que debe ser puro).
  useEffect(() => {
    try {
      localStorage.setItem(claveHistorial, JSON.stringify(historial));
    } catch {
      /* almacenamiento no disponible: el historial sigue en memoria */
    }
  }, [historial, claveHistorial]);

  function seleccionarCategoria(id) {
    setCategoriaId(id);
    setPagina(1);
  }

  // NUEVO: quita el filtro de dependencia y vuelve a la primera página
  function quitarDependencia() {
    setSearchParams({});
    setPagina(1);
  }

  function cambiarPagina(nueva) {
    setPagina(nueva);
    seccionRef.current?.scrollIntoView({ block: "start" });
  }

  function registrarConsulta(activo) {
    const registro = {
      id: activo.id,
      nombreInventario: activo.nombreInventario,
      placa: activo.placa,
      marca: activo.marca,
      categoriaId: clasificar(activo).id,
      consultadoEn: Date.now(),
    };

    setHistorial(previos =>
      [registro, ...previos.filter(item => item.id !== registro.id)]
        .slice(0, MAX_HISTORIAL)
    );
  }

  const categoria = TODAS_LAS_CATEGORIAS.find((c) => c.id === categoriaId) ?? null;
  const totalMostrado = paginacion?.total ?? 0;
  const totalPaginas = paginacion?.totalPaginas ?? 0;
  const sinResultados = !error && !cargando && activos.length === 0;
  // NUEVO: el nombre sale de los propios activos que devolvió el backend
  const nombreDependencia = searchParams.get("nombre");

  return (
    <div className="activos">
      <div className="activos__distribucion">

        <section className="activos__principal" ref={seccionRef}>

          <header className="activos__encabezado">
            {["ADMINISTRADOR", "SUPER_ADMINISTRADOR"].includes(usuario.rol) && (
              <Link to = "/activos/nuevo" className="activos__nuevo">
                <Plus size={18} aria-hidden="true" /> Registrar activo
              </Link>
            )}
            <h1>Gestión de activos</h1>
            <p>Consulta y administra los activos tecnológicos de la Gobernación</p>
          </header>

          <div className="activos__buscador">
            <Search size={20} aria-hidden="true" />
            <input
              type="search"
              value={busqueda}
              onChange={e => setBusqueda(e.target.value)}
              placeholder="Buscar por placa, código, serial, marca, nombre o responsable..."
              aria-label="Buscar activos"
            />
            {busqueda && (
              <button type="button" onClick={() => setBusqueda("")} aria-label="Limpiar búsqueda">
                <X size={18} />
              </button>
            )}
          </div>

          {/* NUEVO: etiqueta del filtro de dependencia activo */}
          {dependenciaId && (
            <div className="activos__filtro">
              <Building2 size={16} aria-hidden="true" />
              <span>Dependencia: {nombreDependencia ?? "seleccionada"}</span>
              <button type="button" onClick={quitarDependencia} aria-label="Quitar filtro de dependencia">
                <X size={15} />
              </button>
            </div>
          )}

          <Categorias seleccionada={categoriaId} onSeleccionar={seleccionarCategoria} />

          <div className="activos__titulo">
            <h2>{categoria ? categoria.nombre : "Activos tecnológicos"}</h2>
            <span>
              {paginacion
                ? `${totalMostrado.toLocaleString("es-CO")} ${categoria ? "coincidencias" : "registros"}`
                : ""}
            </span>
          </div>

          {error && (
            <div className="activos__error" role="alert">
              {error}
              <button type="button" onClick={() => setIntento(i => i + 1)}>
                <RefreshCw size={15} aria-hidden="true" /> Reintentar
              </button>
            </div>
          )}

          {sinResultados && (
            <p className="activos__vacio">
              No se encontraron activos para esta selección.
            </p>
          )}

          <ul className="activos__rejilla" aria-busy={cargando}>
            {cargando
              ? Array.from({ length: LIMITE }, (_, i) => (
                  <li key={i} className="activos__esqueleto" aria-hidden="true" />
                ))
              : activos.map(activo => (
                  <TarjetaActivo
                    key={activo.id}
                    activo={activo}
                    onConsultar={registrarConsulta}
                  />
                ))}
          </ul>

          {paginacion && totalPaginas > 0 && (
            <nav className="activos__paginacion" aria-label="Paginación">
              <button
                type="button"
                disabled={pagina <= 1 || cargando}
                onClick={() => cambiarPagina(pagina - 1)}
              >
                <ChevronLeft size={18} aria-hidden="true" /> Anterior
              </button>

              <span>
                Página {pagina} de {totalPaginas.toLocaleString("es-CO")}
                <small> · {totalMostrado.toLocaleString("es-CO")} resultados</small>
              </span>

              <button
                type="button"
                disabled={pagina >= totalPaginas || cargando}
                onClick={() => cambiarPagina(pagina + 1)}
              >
                Siguiente <ChevronRight size={18} aria-hidden="true" />
              </button>
            </nav>
          )}
        </section>

        <PanelHistorial historial={historial} />

      </div>
    </div>
  );
}