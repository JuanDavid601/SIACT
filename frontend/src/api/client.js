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
  } catch {
    // la respuesta no traía JSON; se deja datos en null
  }

  if (!respuesta.ok) {
    const error = new Error(
      datos?.error || "Error de comunicación con el servidor",
    );
    error.status = respuesta.status;
    throw error;
  }
  return datos;
}
