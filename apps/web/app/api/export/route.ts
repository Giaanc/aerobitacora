import { type NextRequest, NextResponse } from "next/server";

const API_BASE = (process.env.API_BASE_URL ?? "http://localhost:3001").trim();

export async function GET(request: NextRequest) {
  const token = request.cookies.get("ab_token")?.value;
  if (!token) {
    return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  }

  const format = request.nextUrl.searchParams.get("format") ?? "json";
  if (format !== "csv" && format !== "json") {
    return NextResponse.json({ error: "invalid_format" }, { status: 400 });
  }

  try {
    const upstream = await fetch(`${API_BASE}/v1/export?format=${format}`, {
      method: "GET",
      headers: {
        authorization: `Bearer ${token}`
      }
    });

    const body = await upstream.arrayBuffer();
    const contentType = upstream.headers.get("content-type") ?? "application/octet-stream";
    const contentDisposition = upstream.headers.get("content-disposition") ?? "";

    return new NextResponse(body, {
      status: upstream.status,
      headers: {
        "content-type": contentType,
        ...(contentDisposition ? { "content-disposition": contentDisposition } : {})
      }
    });
  } catch {
    return NextResponse.json({ error: "upstream_unreachable" }, { status: 503 });
  }
}
