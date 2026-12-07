import { type NextRequest, NextResponse } from "next/server";
import {
  OAUTH_NEXT_COOKIE,
  OAUTH_STATE_COOKIE,
  buildGoogleAuthUrl,
  createOAuthState,
  isSafeNextPath,
  oauthCookieOptions,
  redirectUriFromRequest,
} from "@/lib/auth";

export async function GET(request: NextRequest) {
  const clientId = process.env.GOOGLECLIENT_ID;

  if (!clientId) {
    return NextResponse.redirect(
      new URL("/?error=not_configured", request.url),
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

  response.cookies.set(OAUTH_STATE_COOKIE, state, oauthCookieOptions);

  const next = request.nextUrl.searchParams.get("next");
  if (isSafeNextPath(next)) {
    response.cookies.set(OAUTH_NEXT_COOKIE, next, oauthCookieOptions);
  }

  return response;
}
