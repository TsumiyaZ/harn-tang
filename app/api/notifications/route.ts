import type { NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import {
  loadAppState,
  markAllNotificationsReadRecord,
  markNotificationReadRecord,
} from "@/lib/app-data";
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
    const state = await loadAppState(session);
    const unreadCount = state.notifications.filter((n) => !n.isRead).length;
    return Response.json({
      notifications: state.notifications,
      unreadCount,
    });
  } catch {
    return Response.json(
      { error: "notifications_unavailable" },
      { status: 502 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!isProfileStoreConfigured()) {
    return Response.json({ error: "store_not_configured" }, { status: 503 });
  }

  let body: { id?: unknown; all?: unknown };
  try {
    body = (await request.json()) as { id?: unknown; all?: unknown };
  } catch {
    return Response.json({ error: "invalid_body" }, { status: 400 });
  }

  try {
    if (body.all === true) {
      const updated = await markAllNotificationsReadRecord(session);
      return Response.json({ ok: true, updated });
    }

    if (typeof body.id === "string" && body.id.trim().length > 0) {
      const ok = await markNotificationReadRecord(session, body.id);
      if (!ok) {
        return Response.json({ error: "invalid_notification_id" }, { status: 400 });
      }
      return Response.json({ ok: true });
    }

    return Response.json({ error: "invalid_body" }, { status: 400 });
  } catch {
    return Response.json(
      { error: "notification_update_failed" },
      { status: 502 },
    );
  }
}
