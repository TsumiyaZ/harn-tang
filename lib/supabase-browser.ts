"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cachedClient: SupabaseClient | null = null;
let cachedKey = "";

/**
 * Shared browser Supabase client used solely for Realtime broadcast channels.
 * Auth session persistence is disabled because authentication is handled by
 * our server-issued Google OAuth session cookie.
 */
export function getRealtimeClient(url: string, key: string): SupabaseClient {
  const cacheId = `${url}|${key}`;
  if (cachedClient && cachedKey === cacheId) {
    return cachedClient;
  }

  cachedClient = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  });
  cachedKey = cacheId;
  return cachedClient;
}
