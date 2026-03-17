"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { useAuth } from "../../../lib/auth-context";

const ERROR_LABELS: Record<string, string> = {
  invalid_credentials: "Correo o contraseña incorrectos.",
  email_and_password_required: "El correo y la contraseña son requeridos.",
  login_failed: "Error al iniciar sesion. Intenta de nuevo.",
  upstream_unreachable: "No se puede conectar con el backend."
};

function label(code: string) {
  return ERROR_LABELS[code] ?? code;
}

export default function LoginPage() {
  const { login } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setLoading(true);
    setError(null);
    try {
      await login(
        form.get("email") as string,
        form.get("password") as string
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "login_failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-card">
      <div className="auth-header">
        <span className="hero-kicker">AeroBitacora</span>
        <h1 className="auth-title">Bienvenido</h1>
        <p className="auth-subtitle">Ingresa a tu bitacora de vuelo</p>
      </div>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {error && (
          <div className="auth-message auth-message--error" role="alert">
            <span>{label(error)}</span>
            {error === "upstream_unreachable" ? (
              <span className="auth-message-hint">
                Si estas en local, inicia <code className="auth-inline-code">pnpm dev:web</code> o{" "}
                <code className="auth-inline-code">pnpm dev:api</code>.
              </span>
            ) : null}
          </div>
        )}

        <div className="auth-field">
          <label className="auth-label" htmlFor="email">
            Correo electronico
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            className="auth-input"
            placeholder="piloto@ejemplo.com"
            disabled={loading}
          />
        </div>

        <div className="auth-field">
          <label className="auth-label" htmlFor="password">
            Contrasena
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="auth-input"
            placeholder="..."
            disabled={loading}
          />
        </div>

        <button
          type="submit"
          className="auth-button"
          disabled={loading}
          aria-busy={loading}
        >
          {loading ? "Ingresando..." : "Ingresar"}
        </button>
      </form>

      <p className="auth-footer">
        No tienes cuenta?{" "}
        <Link href="/register" className="auth-link">
          Registrate aqui
        </Link>
      </p>
    </div>
  );
}
