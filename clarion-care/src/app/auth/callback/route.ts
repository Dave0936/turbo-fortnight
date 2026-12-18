import { NextResponse, type NextRequest } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";

/** Magic-link and invite landing: swaps the one-time code for a session, then continues. */
export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"));
  if (code) {
    const supabase = await getServerSupabase();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      await supabase.rpc("claim_my_memberships");
      return NextResponse.redirect(new URL(next, url.origin));
    }
  }
  const area = next.startsWith("/admin") ? "admin" : "family";
  return NextResponse.redirect(new URL(`/${area}/login?error=link`, url.origin));
}

function safeNext(n: string | null): string {
  return n && n.startsWith("/") && !n.startsWith("//") ? n : "/family";
}
