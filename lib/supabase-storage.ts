import { getSupabaseConfig, type SupabaseRpcConfig } from "@/lib/supabase";

export const PAYMENT_QR_BUCKET = "payment-qrs";
export const PAYMENT_QR_MAX_BYTES = 5 * 1024 * 1024;

export const MEDIA_BUCKET = "media";
export const MEDIA_MAX_BYTES = 5 * 1024 * 1024;
export type MediaFolder = "groups" | "bills" | "slips";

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

export function isAllowedMediaType(type: string): boolean {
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

function bucketPublicBaseUrl(config: SupabaseRpcConfig, bucket: string): string {
  return `${config.url}/storage/v1/object/public/${bucket}/`;
}

function pathFromBucketUrl(
  bucket: string,
  value: string | null | undefined,
  config = getSupabaseConfig(),
): string | null {
  if (!value || !config) return null;
  const trimmed = value.trim();
  const base = bucketPublicBaseUrl(config, bucket);
  if (!trimmed.startsWith(base)) return null;
  const path = trimmed.slice(base.length);
  if (
    !path ||
    path.includes("..") ||
    path.includes("?") ||
    path.includes("#")
  ) {
    return null;
  }
  return path;
}

async function uploadToBucket(
  config: SupabaseRpcConfig,
  bucket: string,
  path: string,
  file: { bytes: ArrayBuffer; type: string },
): Promise<string> {
  const response = await fetch(
    `${config.url}/storage/v1/object/${bucket}/${path}`,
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

  return `${bucketPublicBaseUrl(config, bucket)}${path}`;
}

/** Public URL the app renders for an uploaded payment QR. */
export function paymentQrPublicUrl(
  config: SupabaseRpcConfig,
  path: string,
): string {
  return `${bucketPublicBaseUrl(config, PAYMENT_QR_BUCKET)}${path}`;
}

/**
 * Extract the storage object path from a public URL, but only when the URL
 * points at this project's `payment-qrs` bucket. Returns null otherwise.
 */
export function paymentQrPathFromUrl(
  value: string | null | undefined,
  config = getSupabaseConfig(),
): string | null {
  return pathFromBucketUrl(PAYMENT_QR_BUCKET, value, config);
}

/**
 * Extract the storage object path from a public URL, but only when the URL
 * points at this project's `media` bucket under an allowed folder.
 */
export function mediaPathFromUrl(
  value: string | null | undefined,
  folder?: MediaFolder,
  config = getSupabaseConfig(),
): string | null {
  const path = pathFromBucketUrl(MEDIA_BUCKET, value, config);
  if (!path) return null;
  if (folder && !path.startsWith(`${folder}/`)) return null;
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
  return uploadToBucket(config, PAYMENT_QR_BUCKET, path, file);
}

export async function uploadMediaImage(
  config: SupabaseRpcConfig,
  folder: MediaFolder,
  userId: string,
  file: { bytes: ArrayBuffer; type: string },
): Promise<string> {
  const extension = EXTENSION_BY_MIME[file.type];
  if (!extension) throw new Error("unsupported_type");

  const path = `${folder}/${userId}/${crypto.randomUUID()}.${extension}`;
  return uploadToBucket(config, MEDIA_BUCKET, path, file);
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

/** Best-effort delete for replaced/removed group or bill images in `media`. */
export async function deleteMediaImage(
  config: SupabaseRpcConfig,
  url: string | null | undefined,
  folder?: MediaFolder,
): Promise<boolean> {
  const path = mediaPathFromUrl(url, folder, config);
  if (!path) return false;

  try {
    const response = await fetch(
      `${config.url}/storage/v1/object/${MEDIA_BUCKET}/${path}`,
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
