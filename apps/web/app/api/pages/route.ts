import { type NextRequest, NextResponse } from "next/server";

const API_BASE = (process.env.API_BASE_URL ?? "http://localhost:3001").trim();

export async function GET(request: NextRequest) {
  const token = request.cookies.get("ab_token")?.value;
  if (!token) {
    return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  }

  try {
    const upstream = await fetch(`${API_BASE}/v1/pages`, {
      headers: { authorization: `Bearer ${token}` }
    });
    const text = await upstream.text();
    return new NextResponse(text, {
      status: upstream.status,
      headers: { "content-type": "application/json" }
    });
  } catch {
    return NextResponse.json({ error: "upstream_unreachable" }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const token = request.cookies.get("ab_token")?.value;
  if (!token) {
    return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  }

  const body = await request.text();

  try {
    const upstream = await fetch(`${API_BASE}/v1/pages`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`
      },
      body
    });
    const text = await upstream.text();
    return new NextResponse(text, {
      status: upstream.status,
      headers: { "content-type": "application/json" }
    });
  } catch {
    return NextResponse.json({ error: "upstream_unreachable" }, { status: 503 });
  }
}
