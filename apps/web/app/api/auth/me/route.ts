import { type NextRequest, NextResponse } from "next/server";

const API_BASE = (process.env.API_BASE_URL ?? "http://localhost:3001").trim();
const SEVEN_DAYS = 7 * 24 * 60 * 60;
const IS_SECURE = process.env.SECURE_COOKIES === "true";

export interface MeResponse {
  pilotId: string | null;
  email: string | null;
  name: string | null;
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get("ab_token")?.value;
  if (!token) {
    // No token — unauthenticated, but not an error for a session-check endpoint
    return NextResponse.json<MeResponse>({ pilotId: null, email: null, name: null });
  }

  try {
    const upstream = await fetch(`${API_BASE}/v1/auth/me`, {
      headers: { authorization: `Bearer ${token}` },
    });

    if (!upstream.ok) {
      return NextResponse.json<MeResponse>({ pilotId: null, email: null, name: null });
    }

    const data = (await upstream.json()) as {
      pilotId: string;
      email: string;
      name: string | null;
    };

    const response = NextResponse.json<MeResponse>(data);

    // Re-set the ab_user display cookie so the UI recovers without a full re-login
    response.cookies.set(
      "ab_user",
      encodeURIComponent(JSON.stringify({ pilotId: data.pilotId, email: data.email, name: data.name })),
      {
        httpOnly: false,
        secure: IS_SECURE,
        sameSite: "lax",
        maxAge: SEVEN_DAYS,
        path: "/",
      }
    );

    return response;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    process.stderr.write(
      `[/api/auth/me] Failed to reach upstream auth service (apiBase=${API_BASE}): ${detail}\n`
    );
    return NextResponse.json<MeResponse>({ pilotId: null, email: null, name: null });
  }
}
