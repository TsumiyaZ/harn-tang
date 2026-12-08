import { getSupabaseConfig, type SupabaseRpcConfig } from "@/lib/supabase";

export const PAYMENT_QR_BUCKET = "payment-qrs";
export const PAYMENT_QR_MAX_BYTES = 5 * 1024 * 1024;

export const PAYMENT_QR_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

const EXTENSION_BY_MIME: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export function isAllowedPaymentQrType(type: string): boolean {
  return type in EXTENSION_BY_MIME;
}

function storageHeaders(config: SupabaseRpcConfig, contentType?: string) {
  const headers: Record<string, string> = {
    apikey: config.key,
    Authorization: `Bearer ${config.key}`,
  };
  if (contentType) headers["Content-Type"] = contentType;
  return headers;
}

function publicBaseUrl(config: SupabaseRpcConfig): string {
  return `${config.url}/storage/v1/object/public/${PAYMENT_QR_BUCKET}/`;
}

/** Public URL the app renders for an uploaded payment QR. */
export function paymentQrPublicUrl(
  config: SupabaseRpcConfig,
  path: string,
): string {
  return `${publicBaseUrl(config)}${path}`;
}

/**
 * Extract the storage object path from a public URL, but only when the URL
 * points at this project's `payment-qrs` bucket. Returns null otherwise.
 */
export function paymentQrPathFromUrl(
  value: string | null | undefined,
  config = getSupabaseConfig(),
): string | null {
  if (!value || !config) return null;
  const trimmed = value.trim();
  const base = publicBaseUrl(config);
  if (!trimmed.startsWith(base)) return null;
  const path = trimmed.slice(base.length);
  if (!path || path.includes("..") || path.includes("?") || path.includes("#")) {
    return null;
  }
  return path;
}

export async function uploadPaymentQr(
  config: SupabaseRpcConfig,
  userId: string,
  file: { bytes: ArrayBuffer; type: string },
): Promise<string> {
  const extension = EXTENSION_BY_MIME[file.type];
  if (!extension) throw new Error("unsupported_type");

  const path = `${userId}/${crypto.randomUUID()}.${extension}`;
  const response = await fetch(
    `${config.url}/storage/v1/object/${PAYMENT_QR_BUCKET}/${path}`,
    {
      method: "POST",
      headers: {
        ...storageHeaders(config, file.type),
        "cache-control": "max-age=3600",
        "x-upsert": "false",
      },
      body: file.bytes,
      cache: "no-store",
    },
  );

  if (!response.ok) {
    throw new Error(`storage_upload_failed_${response.status}`);
  }

  return paymentQrPublicUrl(config, path);
}

/** Best-effort delete; a missing key or object must never break a profile save. */
export async function deletePaymentQr(
  config: SupabaseRpcConfig,
  url: string | null | undefined,
): Promise<boolean> {
  const path = paymentQrPathFromUrl(url, config);
  if (!path) return false;

  try {
    const response = await fetch(
      `${config.url}/storage/v1/object/${PAYMENT_QR_BUCKET}/${path}`,
      {
        method: "DELETE",
        headers: storageHeaders(config),
        cache: "no-store",
      },
    );
    return response.ok;
  } catch {
    return false;
  }
}
