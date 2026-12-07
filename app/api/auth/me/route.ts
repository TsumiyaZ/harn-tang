import { getSession } from "@/lib/session";
import { fetchStoredProfile } from "@/lib/supabase";

export async function GET() {
  const session = await getSession();

  if (!session) {
    return Response.json({ user: null }, { status: 401 });
  }

  const stored = await fetchStoredProfile(session.sub).catch(() => null);

  return Response.json({
    user: {
      sub: session.sub,
      email: stored?.email ?? session.email,
      name: stored?.name ?? session.name,
      picture: stored?.avatarUrl ?? session.picture ?? null,
    },
  });
}
