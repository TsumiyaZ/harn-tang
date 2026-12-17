import type { MediaFolder } from "@/lib/supabase-storage";

export const IMAGE_UPLOAD_MAX_BYTES = 5 * 1024 * 1024;
export const IMAGE_UPLOAD_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export async function compressImageFile(
  file: File,
  options: { maxDimension?: number; quality?: number; thresholdBytes?: number } = {},
): Promise<File> {
  const {
    maxDimension = 1200,
    quality = 0.84,
    thresholdBytes = 400_000,
  } = options;

  const compressible = ["image/jpeg", "image/png", "image/webp"].includes(
    file.type.toLowerCase(),
  );
  if (!compressible) return file;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("decode_failed"));
      element.src = objectUrl;
    });

    const maxSide = Math.max(img.naturalWidth, img.naturalHeight);
    if (maxSide <= maxDimension && file.size <= thresholdBytes) {
      return file;
    }

    const scale = maxSide > maxDimension ? maxDimension / maxSide : 1;
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality),
    );
    if (!blob) return file;
    if (blob.size >= file.size && maxSide <= maxDimension) return file;

    return new File([blob], "upload.jpg", { type: "image/jpeg" });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function uploadMediaFile(
  file: File,
  folder: MediaFolder,
  options?: { maxDimension?: number; quality?: number },
): Promise<string> {
  const prepared = await compressImageFile(file, {
    maxDimension: options?.maxDimension ?? (folder === "groups" ? 720 : 1600),
    quality: options?.quality ?? 0.85,
  });

  if (prepared.size > IMAGE_UPLOAD_MAX_BYTES) {
    throw new Error("file_too_large");
  }

  const form = new FormData();
  form.append("folder", folder);
  form.append("file", prepared);

  const response = await fetch("/api/uploads/image", {
    method: "POST",
    body: form,
    cache: "no-store",
  });

  const data = (await response.json().catch(() => null)) as {
    url?: string;
    error?: string;
  } | null;

  if (!response.ok || !data?.url) {
    throw new Error(data?.error ?? "upload_failed");
  }

  return data.url;
}
