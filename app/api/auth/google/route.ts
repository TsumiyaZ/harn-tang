import { type NextRequest, NextResponse } from "next/server";
import {
  OAUTH_NEXT_COOKIE,
  OAUTH_STATE_COOKIE,
  baseUrlFromRequest,
  buildGoogleAuthUrl,
  createOAuthState,
  isSafeNextPath,
  oauthCookieOptions,
  redirectUriFromRequest,
} from "@/lib/auth";

export async function GET(request: NextRequest) {
  const clientId = process.env.GOOGLECLIENT_ID;
  const base = baseUrlFromRequest(request);

  if (!clientId) {
    return NextResponse.redirect(
      new URL("/?error=not_configured", base.origin),
    );
  }

  const state = createOAuthState();
  const response = NextResponse.redirect(
    buildGoogleAuthUrl({
      clientId,
      redirectUri: redirectUriFromRequest(request),
      state,
    }),
  );

  response.cookies.set(
    OAUTH_STATE_COOKIE,
    state,
    oauthCookieOptions(base.secure),
  );

  const next = request.nextUrl.searchParams.get("next");
  if (isSafeNextPath(next)) {
    response.cookies.set(
      OAUTH_NEXT_COOKIE,
      next,
      oauthCookieOptions(base.secure),
    );
  }

  return response;
}
