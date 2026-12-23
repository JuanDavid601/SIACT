import { createContext, useContext, useEffect, useState } from "react";
import { api, registrarAlExpirarSesion } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    registrarAlExpirarSesion(() => setUsuario(null));
    return () => registrarAlExpirarSesion(null);
  }
)

  useEffect(() => {
    async function verificarSesion() {
      try {
        const datos = await api("/api/auth/me");
        setUsuario(datos.usuario);
      } catch {
        setUsuario(null);
      } finally {
        setCargando(false);
      }
    }
    verificarSesion();
  }, []);

  async function login(correo, contrasena) {
    const datos = await api("/api/auth/login", {
      method: "POST",
      body: { correo, contrasena },
    });
    setUsuario(datos.usuario);
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    setUsuario(null);
  }

  return (
    <AuthContext.Provider value={{ usuario, cargando, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
