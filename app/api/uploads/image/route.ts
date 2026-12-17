import type { NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import { getSupabaseConfig } from "@/lib/supabase";
import {
  MEDIA_MAX_BYTES,
  isAllowedMediaType,
  uploadMediaImage,
  type MediaFolder,
} from "@/lib/supabase-storage";

const ALLOWED_FOLDERS = new Set<MediaFolder>(["groups", "bills"]);

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const config = getSupabaseConfig();
  if (!config) {
    return Response.json(
      { error: "storage_not_configured" },
      { status: 503 },
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "invalid_body" }, { status: 400 });
  }

  const folderRaw = form.get("folder");
  const folder =
    typeof folderRaw === "string" && ALLOWED_FOLDERS.has(folderRaw as MediaFolder)
      ? (folderRaw as MediaFolder)
      : null;
  if (!folder) {
    return Response.json({ error: "invalid_folder" }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "missing_file" }, { status: 400 });
  }
  if (!isAllowedMediaType(file.type)) {
    return Response.json({ error: "unsupported_type" }, { status: 400 });
  }
  if (file.size <= 0 || file.size > MEDIA_MAX_BYTES) {
    return Response.json({ error: "file_too_large" }, { status: 400 });
  }

  try {
    const url = await uploadMediaImage(config, folder, session.sub, {
      bytes: await file.arrayBuffer(),
      type: file.type,
    });
    return Response.json({ url });
  } catch {
    return Response.json({ error: "upload_failed" }, { status: 502 });
  }
}
