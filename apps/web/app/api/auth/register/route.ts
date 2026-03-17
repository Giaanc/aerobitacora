import { type NextRequest, NextResponse } from "next/server";

const API_BASE = (process.env.API_BASE_URL ?? "http://localhost:3001").trim();
const SEVEN_DAYS = 7 * 24 * 60 * 60;
const IS_SECURE = process.env.SECURE_COOKIES === "true";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  try {
    const upstream = await fetch(`${API_BASE}/v1/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body)
    });

    const data = (await upstream.json()) as {
      pilotId?: string;
      email?: string;
      name?: string | null;
      token?: string;
      message?: string;
      error?: string;
    };

    if (!upstream.ok) {
      return NextResponse.json(
        { error: data.message ?? data.error ?? "register_failed" },
        { status: upstream.status }
      );
    }

    const { pilotId, email, name, token } = data;
    if (!token || !pilotId || !email) {
      return NextResponse.json({ error: "invalid_upstream_response" }, { status: 502 });
    }

    const response = NextResponse.json({ pilotId, email, name: name ?? null });

    response.cookies.set("ab_token", token, {
      httpOnly: true,
      secure: IS_SECURE,
      sameSite: "lax",
      maxAge: SEVEN_DAYS,
      path: "/"
    });

    response.cookies.set(
      "ab_user",
      encodeURIComponent(JSON.stringify({ pilotId, email, name: name ?? null })),
      {
        httpOnly: false,
        secure: IS_SECURE,
        sameSite: "lax",
        maxAge: SEVEN_DAYS,
        path: "/"
      }
    );

    return response;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    process.stderr.write(
      `[/api/auth/register] Failed to reach upstream auth service (apiBase=${API_BASE}): ${detail}\n`
    );
    return NextResponse.json({ error: "upstream_unreachable" }, { status: 503 });
  }
}
