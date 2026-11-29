// Mismas categorías (id y palabras) que usa el frontend para los íconos.
const CATEGORIAS = [
  { id: "portatiles", palabras: ["PORTATIL", "LAPTOP", "NOTEBOOK"] },
  {
    id: "escritorio",
    generica: true,
    palabras: ["COMPUTADOR", "TORRE", "ESCRITORIO", "CPU"],
  },
  { id: "monitores", palabras: ["MONITOR", "PANTALLA"] },
  { id: "impresoras", palabras: ["IMPRESORA", "ESCANER", "SCANNER"] },
  { id: "telefonia", palabras: ["TELEFONO", "CELULAR", "SMARTPHONE", "FAX"] },
  { id: "redes", palabras: ["SWITCH", "ROUTER", "ACCESS POINT", "WIFI"] },
  { id: "servidores", palabras: ["SERVIDOR", "SERVER", "RACK"] },
  { id: "tabletas", palabras: ["TABLET"] },
  { id: "camaras", palabras: ["CAMARA"] },
  { id: "proyectores", palabras: ["PROYECTOR", "VIDEOBEAM"] },
  { id: "perifericos", palabras: ["TECLADO", "MOUSE"] },
  { id: "almacenamiento", palabras: ["DISCO", "ALMACENAMIENTO"] },
];

const IDS_CATEGORIAS = [...CATEGORIAS.map((c) => c.id), "otros"];

const ORDEN = [...CATEGORIAS].sort(
  (a, b) => Number(!!a.generica) - Number(!!b.generica),
);

const contiene = (palabra) => ({
  nombreInventario: { contains: palabra, mode: "insensitive" },
});

function condicionCategoria(id) {
  if (id === "otros") {
    const todas = ORDEN.flatMap((c) => c.palabras);
    return {
      OR: [{ nombreInventario: null }, { NOT: { OR: todas.map(contiene) } }],
    };
  }

  const posicion = ORDEN.findIndex((c) => c.id === id);
  const categoria = ORDEN[posicion];
  const anteriores = ORDEN.slice(0, posicion).flatMap((c) => c.palabras);

  const condiciones = [{ OR: categoria.palabras.map(contiene) }];
  if (anteriores.length > 0) {
    condiciones.push({ NOT: { OR: anteriores.map(contiene) } });
  }
  return { AND: condiciones };
}

module.exports = { IDS_CATEGORIAS, condicionCategoria };
