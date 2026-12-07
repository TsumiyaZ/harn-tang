import { getSession } from "@/lib/session";
import { loadAppState } from "@/lib/app-data";
import { isProfileStoreConfigured } from "@/lib/supabase";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!isProfileStoreConfigured()) {
    return Response.json({ error: "store_not_configured" }, { status: 503 });
  }

  try {
    const snapshot = await loadAppState(session);
    return Response.json(snapshot);
  } catch {
    return Response.json({ error: "state_unavailable" }, { status: 502 });
  }
}
