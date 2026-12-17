import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/config";
import { getServiceSupabase } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Photo for the living-room tablet, which has no login. The tablet proves itself with its secret
 * token (?t=). We only send the photo of an active member of THAT household's circle, and only
 * from that household's folder. Any failure is a plain 404, so the route reveals nothing.
 */
export async function GET(req: NextRequest) {
  const notFound = () => new NextResponse(null, { status: 404, headers: { "cache-control": "no-store" } });
  if (!isSupabaseConfigured || !process.env.SUPABASE_SERVICE_ROLE_KEY) return notFound();

  const token = req.nextUrl.searchParams.get("t") ?? "";
  const memberId = req.nextUrl.searchParams.get("m") ?? "";
  if (!UUID.test(token) || !UUID.test(memberId)) return notFound();

  const sb = getServiceSupabase();
  const { data: h } = await sb.from("households").select("id").eq("tablet_token", token).maybeSingle();
  if (!h) return notFound();
  const { data: m } = await sb
    .from("circle_members")
    .select("avatar_url")
    .eq("id", memberId)
    .eq("household_id", h.id)
    .eq("is_active", true)
    .maybeSingle();
  if (!m?.avatar_url || !m.avatar_url.startsWith(`${h.id}/`)) return notFound();

  const { data: file } = await sb.storage.from("avatars").download(m.avatar_url);
  if (!file) return notFound();
  return new NextResponse(file, {
    headers: {
      "content-type": file.type || "image/jpeg",
      // Private: the URL carries the tablet token, so shared caches must not keep it.
      "cache-control": "private, max-age=86400",
      "x-content-type-options": "nosniff",
    },
  });
}
