import type { NextRequest } from "next/server";

export const SESSION_COOKIE = "ht_session";
export const OAUTH_STATE_COOKIE = "ht_oauth_state";
export const OAUTH_NEXT_COOKIE = "ht_oauth_next";

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
const OAUTH_COOKIE_TTL_SECONDS = 60 * 10;

export interface SessionUser {
  sub: string;
  email: string;
  name: string;
  picture?: string;
}

export interface Session extends SessionUser {
  exp: number;
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: SESSION_TTL_SECONDS,
};

export const oauthCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: OAUTH_COOKIE_TTL_SECONDS,
};

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

let signingKeyPromise: Promise<CryptoKey> | null = null;

function authSecret(): string {
  const secret = process.env.AUTH_SECRET ?? process.env.GOOGLECLIENT_SECRET;
  if (!secret) {
    throw new Error(
      "AUTH_SECRET (or GOOGLECLIENT_SECRET) is required to sign sessions",
    );
  }
  return secret;
}

function signingKey(): Promise<CryptoKey> {
  if (!signingKeyPromise) {
    signingKeyPromise = crypto.subtle.importKey(
      "raw",
      textEncoder.encode(authSecret()),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign", "verify"],
    );
  }
  return signingKeyPromise;
}

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(
    base64.length + ((4 - (base64.length % 4)) % 4),
    "=",
  );
  const binary = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

export async function createSessionToken(user: SessionUser): Promise<string> {
  const payload: Session = {
    ...user,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const data = encodeBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign(
    "HMAC",
    await signingKey(),
    textEncoder.encode(data),
  );
  return `${data}.${encodeBase64Url(new Uint8Array(signature))}`;
}

export async function verifySessionToken(
  token: string,
): Promise<Session | null> {
  const [data, signature] = token.split(".");
  if (!data || !signature) return null;

  try {
    const valid = await crypto.subtle.verify(
      "HMAC",
      await signingKey(),
      decodeBase64Url(signature),
      textEncoder.encode(data),
    );
    if (!valid) return null;

    const payload = JSON.parse(
      textDecoder.decode(decodeBase64Url(data)),
    ) as Session;

    if (!payload?.sub || !payload.email || typeof payload.exp !== "number") {
      return null;
    }
    if (payload.exp * 1000 < Date.now()) return null;

    return payload;
  } catch {
    return null;
  }
}

export function createOAuthState(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return encodeBase64Url(bytes);
}

export function isSafeNextPath(
  value: string | null | undefined,
): value is string {
  return (
    typeof value === "string" &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("\\")
  );
}

export function buildGoogleAuthUrl(input: {
  clientId: string;
  redirectUri: string;
  state: string;
}): string {
  const params = new URLSearchParams({
    client_id: input.clientId,
    redirect_uri: input.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: input.state,
    access_type: "online",
    prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export interface GoogleTokenResponse {
  access_token?: string;
  id_token?: string;
  expires_in?: number;
  token_type?: string;
  scope?: string;
}

export async function exchangeGoogleCode(input: {
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}): Promise<GoogleTokenResponse> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: input.code,
      client_id: input.clientId,
      client_secret: input.clientSecret,
      redirect_uri: input.redirectUri,
      grant_type: "authorization_code",
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Google token exchange failed (${response.status})`);
  }

  return (await response.json()) as GoogleTokenResponse;
}

export interface GoogleIdTokenPayload {
  iss?: string;
  aud?: string;
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
  exp?: number;
}

export function verifyGoogleIdToken(
  idToken: string,
  clientId: string,
): GoogleIdTokenPayload | null {
  const parts = idToken.split(".");
  if (parts.length !== 3) return null;

  try {
    const payload = JSON.parse(
      textDecoder.decode(decodeBase64Url(parts[1])),
    ) as GoogleIdTokenPayload;

    const issuerOk =
      payload.iss === "https://accounts.google.com" ||
      payload.iss === "accounts.google.com";

    if (!issuerOk) return null;
    if (payload.aud !== clientId) return null;
    if (typeof payload.exp !== "number" || payload.exp * 1000 < Date.now()) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export function toSessionUser(
  payload: GoogleIdTokenPayload,
): SessionUser | null {
  if (!payload.sub || !payload.email) return null;
  const name = payload.name?.trim() || payload.email.split("@")[0];
  return {
    sub: payload.sub,
    email: payload.email,
    name,
    picture: payload.picture,
  };
}

export function redirectUriFromRequest(request: NextRequest): string {
  return new URL("/api/auth/google/callback", request.url).toString();
}
