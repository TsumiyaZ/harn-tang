import { type NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  baseUrlFromRequest,
  verifySessionToken,
} from "@/lib/auth";

export async function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySessionToken(token) : null;
  const { pathname, search } = request.nextUrl;
  const base = baseUrlFromRequest(request);

  if (!session) {
    if (pathname === "/") {
      return NextResponse.next();
    }
    const loginUrl = new URL("/", base.origin);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (pathname === "/") {
    return NextResponse.redirect(new URL("/groups", base.origin));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next|favicon.ico|.*\\.[^/]+$).*)"],
};
