import type { SessionUser } from "@/lib/auth";

export interface SupabaseRpcConfig {
  url: string;
  key: string;
  token: string;
}

/** Server-only Supabase configuration (publishable key + shared RPC token). */
export function getSupabaseConfig(): SupabaseRpcConfig | null {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, "");
  const key = process.env.SUPABASE_ANON_KEY;
  const token = process.env.PROFILE_SYNC_TOKEN;
  if (!url || !key || !token) return null;
  return { url, key, token };
}

export function isProfileStoreConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

export async function callRpc<T>(
  name: string,
  body: Record<string, unknown>,
): Promise<T | null> {
  const config = getSupabaseConfig();
  if (!config) return null;

  const response = await fetch(`${config.url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      apikey: config.key,
      Authorization: `Bearer ${config.key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Supabase RPC ${name} failed (${response.status})${detail ? `: ${detail}` : ""}`,
    );
  }

  const text = await response.text();
  return text ? (JSON.parse(text) as T) : null;
}

/** Upsert the signed-in Google user into Supabase (profiles table). */
export async function syncProfile(user: SessionUser): Promise<void> {
  const config = getSupabaseConfig();
  if (!config) return;

  await callRpc("sync_google_profile", {
    p_token: config.token,
    p_id: user.sub,
    p_email: user.email,
    p_name: user.name,
    p_avatar: user.picture ?? "",
  });
}

export interface StoredProfile {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
}

interface ProfileRow {
  id: string;
  email: string;
  name: string;
  avatar_url: string | null;
}

export async function fetchStoredProfile(
  id: string,
): Promise<StoredProfile | null> {
  const config = getSupabaseConfig();
  if (!config) return null;

  const result = await callRpc<ProfileRow[] | ProfileRow>(
    "get_google_profile",
    { p_token: config.token, p_id: id },
  );

  const row = Array.isArray(result) ? result[0] : result;
  if (!row) return null;

  return {
    id: row.id,
    email: row.email,
    name: row.name,
    avatarUrl: row.avatar_url ?? undefined,
  };
}
