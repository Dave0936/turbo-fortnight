import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/config";
import { getServerSupabase, getServiceSupabase } from "@/lib/supabase/server";

/**
 * Invites a circle member by email. The caller must be signed in and allowed (by RLS) to see the
 * member row: an org member for that household, or its Power of Attorney admin. Only then does the
 * service-role client send the invite.
 */
export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured) return NextResponse.json({ error: "Supabase is not configured" }, { status: 400 });
  const { memberId } = (await req.json().catch(() => ({}))) as { memberId?: string };
  if (!memberId) return NextResponse.json({ error: "memberId is required" }, { status: 400 });

  const supabase = await getServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const { data: member } = await supabase.from("circle_members").select("*").eq("id", memberId).maybeSingle();
  if (!member) return NextResponse.json({ error: "Member not found" }, { status: 404 });
  const [{ data: canOrg }, { data: canPoa }] = await Promise.all([
    supabase.rpc("can_manage_household", { p_household: member.household_id }),
    supabase.rpc("is_poa_admin", { p_household: member.household_id }),
  ]);
  if (!canOrg && !canPoa) return NextResponse.json({ error: "You cannot invite people to this household." }, { status: 403 });
  if (!member.email) return NextResponse.json({ error: "Add an email address first." }, { status: 400 });
  if (member.role === "carer_qr") return NextResponse.json({ error: "Carers use the QR card and do not need a login." }, { status: 400 });

  const origin = process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin;
  const redirectTo = `${origin}/auth/callback?next=/family`;
  const admin = getServiceSupabase();

  // New people get an invite email; people who already have an account get a magic link.
  const invited = await admin.auth.admin.inviteUserByEmail(member.email, { redirectTo, data: { name: member.name } });
  if (!invited.error) return NextResponse.json({ link: `${origin}/family/login`, emailed: true });

  const link = await admin.auth.admin.generateLink({ type: "magiclink", email: member.email, options: { redirectTo } });
  if (link.error) return NextResponse.json({ error: link.error.message }, { status: 500 });
  return NextResponse.json({ link: link.data.properties.action_link, emailed: false });
}
