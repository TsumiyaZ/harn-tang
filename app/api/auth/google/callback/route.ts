import { type NextRequest, NextResponse } from "next/server";
import {
  OAUTH_NEXT_COOKIE,
  OAUTH_STATE_COOKIE,
  SESSION_COOKIE,
  createSessionToken,
  exchangeGoogleCode,
  isSafeNextPath,
  redirectUriFromRequest,
  sessionCookieOptions,
  toSessionUser,
  verifyGoogleIdToken,
} from "@/lib/auth";
import { syncProfile } from "@/lib/supabase";

function failure(request: NextRequest, reason: string) {
  const response = NextResponse.redirect(
    new URL(`/?error=${encodeURIComponent(reason)}`, request.url),
  );
  response.cookies.delete(OAUTH_STATE_COOKIE);
  response.cookies.delete(OAUTH_NEXT_COOKIE);
  return response;
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const oauthError = searchParams.get("error");

  if (oauthError) return failure(request, "google_denied");

  const stateCookie = request.cookies.get(OAUTH_STATE_COOKIE)?.value;
  if (!code || !state || !stateCookie || state !== stateCookie) {
    return failure(request, "invalid_state");
  }

  const clientId = process.env.GOOGLECLIENT_ID;
  const clientSecret = process.env.GOOGLECLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return failure(request, "not_configured");
  }

  try {
    const tokens = await exchangeGoogleCode({
      code,
      clientId,
      clientSecret,
      redirectUri: redirectUriFromRequest(request),
    });

    if (!tokens.id_token) return failure(request, "invalid_token");

    const payload = verifyGoogleIdToken(tokens.id_token, clientId);
    if (!payload) return failure(request, "invalid_token");

    const user = toSessionUser(payload);
    if (!user) return failure(request, "invalid_token");

    try {
      await syncProfile(user);
    } catch {
      // A profile-store outage must not block sign-in.
    }

    const sessionToken = await createSessionToken(user);
    const next = request.cookies.get(OAUTH_NEXT_COOKIE)?.value;
    const destination = isSafeNextPath(next) ? next : "/groups";

    const response = NextResponse.redirect(
      new URL(destination, request.url),
    );
    response.cookies.set(SESSION_COOKIE, sessionToken, sessionCookieOptions);
    response.cookies.delete(OAUTH_STATE_COOKIE);
    response.cookies.delete(OAUTH_NEXT_COOKIE);
    return response;
  } catch {
    return failure(request, "exchange_failed");
  }
}
