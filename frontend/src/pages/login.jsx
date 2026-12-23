import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { useAuth } from "../context/auth.context";
import escudo from "../assets/Emblema-risaralda.png";
import "./login.css";

export default function Login() {
  const { usuario, cargando, login } = useAuth();
  const navigate = useNavigate();
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [verContrasena, setVerContrasena] = useState(false);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  if (!cargando && usuario) return <Navigate to="/dashboard" replace />;

  async function manejarEnvio(evento) {
    evento.preventDefault();
    setError("");
    setEnviando(true);
    try {
      await login(correo, contrasena);
      navigate("/dashboard", { replace: true });
    } catch (e) {
      if (e.status === 401) setError("Correo o contraseña incorrectos.");
      else if (e.status === 400) setError("Revisa que los datos estén completos.");
      else if (e.status ===429) setError ("Demasiados Intentos. Espera un minuto e intenta de nuevo")
      else setError("No se pudo conectar con el servidor. Intenta de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="login">
      <section className="login__marca">
        <img className="login__escudo" src={escudo} alt="Escudo del Departamento de Risaralda" />
        <svg className="login__ola" viewBox="0 0 1440 400" preserveAspectRatio="none" aria-hidden="true">
          <path fill="#009414" d="M0,160 C320,120 640,260 960,240 C1200,225 1340,120 1440,60 L1440,400 L0,400 Z" />
          <path fill="#1a7a1f" d="M0,260 C300,270 620,340 920,330 C1180,320 1340,230 1440,170 L1440,400 L0,400 Z" />
        </svg>
      </section>

      <section className="login__panel">
        <form className="login__form" onSubmit={manejarEnvio}>
          <header>
            <h1 className="login__titulo">SIACT</h1>
            <p className="login__sub">Portal de consulta de activos tecnológicos</p>
          </header>

          <div className="login__grupo">
            <label htmlFor="correo">CORREO</label>
            <div className="login__campo">
              <Mail size={20} aria-hidden="true" />
              <input
                id="correo"
                type="email"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                autoComplete="username"
                required
                autoFocus
              />
            </div>
          </div>

          <div className="login__grupo">
            <label htmlFor="contrasena">CONTRASEÑA</label>
            <div className="login__campo">
              <Lock size={20} aria-hidden="true" />
              <input
                id="contrasena"
                type={verContrasena ? "text" : "password"}
                value={contrasena}
                onChange={(e) => setContrasena(e.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="login__ojo"
                onClick={() => setVerContrasena((v) => !v)}
                aria-label={verContrasena ? "Ocultar contraseña" : "Mostrar contraseña"}
                aria-pressed={verContrasena}
              >
                {verContrasena ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>

          {error && <p className="login__error" role="alert">{error}</p>}

          <button type="submit" className="login__enviar" disabled={enviando}>
            {enviando ? "INGRESANDO..." : "INGRESAR"}
          </button>
        </form>
      </section>
    </main>
  );
}