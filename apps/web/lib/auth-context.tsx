"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode
} from "react";
import { useRouter } from "next/navigation";

export interface AuthUser {
  pilotId: string;
  email: string;
  name: string | null;
}

interface AuthState {
  user: AuthUser | null;
  loading: boolean;
  error: string | null;
}

interface AuthContextValue extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  register: (
    email: string,
    password: string,
    name: string,
    licenseNumber?: string
  ) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readUserCookie(): AuthUser | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/ab_user=([^;]+)/);
  if (!match) return null;
  try {
    return JSON.parse(decodeURIComponent(match[1]!)) as AuthUser;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<AuthState>({
    user: null,
    loading: true,
    error: null
  });

  // Hydrate from the non-httpOnly display cookie on mount.
  // If the display cookie is missing but the httpOnly JWT is still valid,
  // call /api/auth/me to recover the session without a full re-login.
  useEffect(() => {
    const user = readUserCookie();
    if (user) {
      setState({ user, loading: false, error: null });
      return;
    }
    // Cookie may have been cleared — try to recover via the server-side token
    void fetch("/api/auth/me")
      .then(async (res) => {
        if (!res.ok) {
          setState({ user: null, loading: false, error: null });
          return;
        }
        const data = (await res.json()) as {
          pilotId: string | null;
          email: string | null;
          name: string | null;
        };
        if (data.pilotId && data.email) {
          setState({
            user: { pilotId: data.pilotId, email: data.email, name: data.name },
            loading: false,
            error: null,
          });
        } else {
          setState({ user: null, loading: false, error: null });
        }
      })
      .catch(() => {
        setState({ user: null, loading: false, error: null });
      });
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      setState((s) => ({ ...s, loading: true, error: null }));
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, password })
        });
        const data = (await res.json()) as {
          pilotId?: string;
          email?: string;
          name?: string | null;
          error?: string;
        };
        if (!res.ok) throw new Error(data.error ?? "login_failed");
        const user: AuthUser = {
          pilotId: data.pilotId!,
          email: data.email!,
          name: data.name ?? null
        };
        setState({ user, loading: false, error: null });
        router.replace("/");
      } catch (err) {
        const msg = err instanceof Error ? err.message : "login_failed";
        setState((s) => ({ ...s, loading: false, error: msg }));
        throw err;
      }
    },
    [router]
  );

  const register = useCallback(
    async (email: string, password: string, name: string, licenseNumber?: string) => {
      setState((s) => ({ ...s, loading: true, error: null }));
      try {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, password, name, licenseNumber })
        });
        const data = (await res.json()) as {
          pilotId?: string;
          email?: string;
          name?: string | null;
          error?: string;
        };
        if (!res.ok) throw new Error(data.error ?? "register_failed");
        const user: AuthUser = {
          pilotId: data.pilotId!,
          email: data.email!,
          name: data.name ?? null
        };
        setState({ user, loading: false, error: null });
        router.replace("/");
      } catch (err) {
        const msg = err instanceof Error ? err.message : "register_failed";
        setState((s) => ({ ...s, loading: false, error: msg }));
        throw err;
      }
    },
    [router]
  );

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setState({ user: null, loading: false, error: null });
    router.replace("/login");
  }, [router]);

  return (
    <AuthContext.Provider value={{ ...state, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
