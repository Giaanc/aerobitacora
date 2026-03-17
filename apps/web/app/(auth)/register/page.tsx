"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { useAuth } from "../../../lib/auth-context";

const ERROR_LABELS: Record<string, string> = {
  email_already_registered: "Este correo ya está registrado. Intenta iniciar sesión.",
  email_and_password_required: "El correo y la contraseña son requeridos.",
  register_failed: "Error al crear la cuenta. Intenta de nuevo.",
  upstream_unreachable: "No se puede conectar con el backend.",
  passwords_mismatch: "Las contraseñas no coinciden.",
  password_too_short: "La contraseña debe tener al menos 8 caracteres."
};

function label(code: string) {
  return ERROR_LABELS[code] ?? code;
}

export default function RegisterPage() {
  const { register } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = form.get("password") as string;
    const confirm = form.get("confirm") as string;

    if (password !== confirm) {
      setError("passwords_mismatch");
      return;
    }
    if (password.length < 8) {
      setError("password_too_short");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await register(
        form.get("email") as string,
        password,
        form.get("name") as string,
        (form.get("licenseNumber") as string) || undefined
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "register_failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-card">
      <div className="auth-header">
        <span className="hero-kicker">✈ AeroBitacora</span>
        <h1 className="auth-title">Crear cuenta</h1>
        <p className="auth-subtitle">Registra tu perfil de piloto</p>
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
          <label className="auth-label" htmlFor="name">
            Nombre completo
          </label>
          <input
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            required
            className="auth-input"
            placeholder="Juan Pérez"
            disabled={loading}
          />
        </div>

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
          <label className="auth-label" htmlFor="licenseNumber">
            Número de licencia{" "}
            <span className="auth-label-optional">(opcional)</span>
          </label>
          <input
            id="licenseNumber"
            name="licenseNumber"
            type="text"
            className="auth-input"
            placeholder="COL-ATPL-0001"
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
            autoComplete="new-password"
            required
            minLength={8}
            className="auth-input"
            placeholder="Mínimo 8 caracteres"
            disabled={loading}
          />
        </div>

        <div className="auth-field">
          <label className="auth-label" htmlFor="confirm">
            Confirmar contraseña
          </label>
          <input
            id="confirm"
            name="confirm"
            type="password"
            autoComplete="new-password"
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
          {loading ? "Creando cuenta…" : "Crear cuenta"}
        </button>
      </form>

      <p className="auth-footer">
        ¿Ya tienes cuenta?{" "}
        <Link href="/login" className="auth-link">
          Ingresar aquí
        </Link>
      </p>
    </div>
  );
}
