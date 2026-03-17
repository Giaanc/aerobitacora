import { NextResponse } from "next/server";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set("ab_token", "", { httpOnly: true, maxAge: 0, path: "/" });
  response.cookies.set("ab_user", "", { httpOnly: false, maxAge: 0, path: "/" });
  return response;
}
