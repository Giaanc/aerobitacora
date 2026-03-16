"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type FormEvent, useState } from "react";
import { useAuth } from "../../../lib/auth-context";

const ERROR_LABELS: Record<string, string> = {
  invalid_credentials: "Correo o contraseña incorrectos.",
  email_and_password_required: "El correo y la contraseña son requeridos.",
  login_failed: "Error al iniciar sesión. Intenta de nuevo.",
  upstream_unreachable: "No se puede conectar con el servidor. Intenta más tarde."
};

function label(code: string) {
  return ERROR_LABELS[code] ?? "Error inesperado. Intenta de nuevo.";
}

export default function LoginPage() {
  const { login } = useAuth();
  const searchParams = useSearchParams();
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
      // login() redirects on success via router.replace("/")
      const next = searchParams.get("next");
      if (next && next.startsWith("/")) {
        window.location.href = next;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "login_failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-card">
      <div className="auth-header">
        <span className="hero-kicker">✈ AeroBitacora</span>
        <h1 className="auth-title">Bienvenido</h1>
        <p className="auth-subtitle">Ingresa a tu bitácora de vuelo</p>
      </div>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {error && (
          <div className="auth-message auth-message--error" role="alert">
            {label(error)}
          </div>
        )}

        <div className="auth-field">
          <label className="auth-label" htmlFor="email">
            Correo electrónico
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
            Contraseña
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="auth-input"
            placeholder="••••••••"
            disabled={loading}
          />
        </div>

        <button
          type="submit"
          className="auth-button"
          disabled={loading}
          aria-busy={loading}
        >
          {loading ? "Ingresando…" : "Ingresar"}
        </button>
      </form>

      <p className="auth-footer">
        ¿No tienes cuenta?{" "}
        <Link href="/register" className="auth-link">
          Regístrate aquí
        </Link>
      </p>
    </div>
  );
}
