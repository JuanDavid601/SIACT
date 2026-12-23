let alExpirarSesion = null;

export function registrarAlExpirarSesion(funcion) {
  alExpirarSesion = funcion;
}

export async function api(path, { method = "GET", body } = {}) {
  const respuesta = await fetch(path, {
    method,
    credentials: "include",
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });

  let datos = null;

  try {
    datos = await respuesta.json();
  } catch {}

  if (!respuesta.ok) {
    if (respuesta.status === 401 && !path.startsWith("/api/auth")) {
      alExpirarSesion?.();
    }

    const error = new Error(
      datos?.error || "Error de comunicación con el servidor",
    );

    error.status = respuesta.status;
    throw error;
  }

  return datos;
}

export async function descargarExcel(
  path,
  nombreArchivo = "reporte-activos.xlsx",
) {
  const respuesta = await fetch(path, {
    method: "GET",
    credentials: "include",
  });

  if (!respuesta.ok) {
    let datos = null;

    try {
      datos = await respuesta.json();
    } catch {}

    if (respuesta.status === 401 && !path.startsWith("/api/auth")) {
      alExpirarSesion?.();
    }

    const error = new Error(
      datos?.error || "No fue posible descargar el archivo",
    );

    error.status = respuesta.status;
    throw error;
  }

  const archivo = await respuesta.blob();
  const url = window.URL.createObjectURL(archivo);

  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombreArchivo;

  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();

  window.URL.revokeObjectURL(url);
}
