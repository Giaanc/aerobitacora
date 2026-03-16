import { type NextRequest, NextResponse } from "next/server";

const API_BASE = (process.env.API_BASE_URL ?? "http://localhost:3001").trim();
const SEVEN_DAYS = 7 * 24 * 60 * 60;

export async function GET(request: NextRequest) {
  const token = request.cookies.get("ab_token")?.value;
  if (!token) {
    return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  }

  try {
    const upstream = await fetch(`${API_BASE}/v1/auth/me`, {
      headers: { authorization: `Bearer ${token}` },
    });

    if (!upstream.ok) {
      return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
    }

    const data = (await upstream.json()) as {
      pilotId: string;
      email: string;
      name: string | null;
    };

    const response = NextResponse.json(data);

    // Re-set the ab_user display cookie so the UI recovers without a full re-login
    response.cookies.set(
      "ab_user",
      encodeURIComponent(JSON.stringify({ pilotId: data.pilotId, email: data.email, name: data.name })),
      {
        httpOnly: false,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: SEVEN_DAYS,
        path: "/",
      }
    );

    return response;
  } catch {
    return NextResponse.json({ error: "upstream_unreachable" }, { status: 503 });
  }
}
