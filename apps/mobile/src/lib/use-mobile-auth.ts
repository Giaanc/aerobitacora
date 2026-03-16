import { useCallback, useEffect, useState } from "react";
import { tokenStorage } from "./token-storage";

const TOKEN_KEY = "ab_token";
const USER_KEY = "ab_user";
const DEVICE_ID_KEY = "ab_device_id";

export type MobileAuthUser = {
  pilotId: string;
  email: string;
  name: string;
};

export type MobileAuthStatus = "loading" | "authenticated" | "unauthenticated";

const getApiBaseUrl = () => {
  // EXPO_PUBLIC_ prefix makes the var available in the client bundle
  const url = process.env["EXPO_PUBLIC_API_BASE_URL"] ?? "http://localhost:3001";
  return url.replace(/\/$/, "");
};

const generateDeviceId = () => {
  const hex = () => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, "0");
  return `mob-${hex()}${hex()}-${hex()}-${hex()}-${hex()}-${hex()}${hex()}${hex()}`;
};

export const useMobileAuth = () => {
  const [status, setStatus] = useState<MobileAuthStatus>("loading");
  const [user, setUser] = useState<MobileAuthUser | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const hydrate = async () => {
      try {
        const [tokenStr, userStr] = await Promise.all([
          tokenStorage.get(TOKEN_KEY),
          tokenStorage.get(USER_KEY)
        ]);
        if (tokenStr && userStr) {
          setUser(JSON.parse(userStr) as MobileAuthUser);
          setStatus("authenticated");
        } else {
          setStatus("unauthenticated");
        }
      } catch {
        setStatus("unauthenticated");
      }
    };
    void hydrate();
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setError(null);
    const res = await fetch(`${getApiBaseUrl()}/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { message?: string };
      const msg = body.message ?? "invalid_credentials";
      setError(msg);
      throw new Error(msg);
    }
    const body = (await res.json()) as {
      pilotId: string;
      email: string;
      name: string;
      token: string;
    };
    const userData: MobileAuthUser = {
      pilotId: body.pilotId,
      email: body.email,
      name: body.name
    };
    await Promise.all([
      tokenStorage.set(TOKEN_KEY, body.token),
      tokenStorage.set(USER_KEY, JSON.stringify(userData))
    ]);
    setUser(userData);
    setStatus("authenticated");
  }, []);

  const register = useCallback(async (email: string, password: string, name: string) => {
    setError(null);
    const res = await fetch(`${getApiBaseUrl()}/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, name })
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { message?: string };
      const msg = body.message ?? "register_failed";
      setError(msg);
      throw new Error(msg);
    }
    const body = (await res.json()) as {
      pilotId: string;
      email: string;
      name: string;
      token: string;
    };
    const userData: MobileAuthUser = {
      pilotId: body.pilotId,
      email: body.email,
      name: body.name
    };
    await Promise.all([
      tokenStorage.set(TOKEN_KEY, body.token),
      tokenStorage.set(USER_KEY, JSON.stringify(userData))
    ]);
    setUser(userData);
    setStatus("authenticated");
  }, []);

  const logout = useCallback(async () => {
    await Promise.all([tokenStorage.remove(TOKEN_KEY), tokenStorage.remove(USER_KEY)]);
    setUser(null);
    setStatus("unauthenticated");
  }, []);

  const getToken = useCallback(() => tokenStorage.get(TOKEN_KEY), []);

  const getDeviceId = useCallback(async () => {
    let id = await tokenStorage.get(DEVICE_ID_KEY);
    if (!id) {
      id = generateDeviceId();
      await tokenStorage.set(DEVICE_ID_KEY, id);
    }
    return id;
  }, []);

  return { status, user, error, login, register, logout, getToken, getDeviceId };
};
