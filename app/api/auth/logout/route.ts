import { type NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, baseUrlFromRequest } from "@/lib/auth";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(SESSION_COOKIE);
  return response;
}

export async function GET(request: NextRequest) {
  const response = NextResponse.redirect(
    new URL("/", baseUrlFromRequest(request).origin),
  );
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
