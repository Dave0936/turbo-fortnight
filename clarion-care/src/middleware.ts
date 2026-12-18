import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { DEMO_COOKIES, isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from "./lib/config";

/**
 * Route guards. /admin/* needs an admin session, /family/* a family session.
 * With Supabase configured the session is a Supabase Auth cookie; in demo mode it is the one-click
 * demo cookie set by the login pages. Who may see which household is enforced again by RLS.
 */
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const area = pathname.startsWith("/admin") ? "admin" : pathname.startsWith("/family") ? "family" : null;
  const isLogin = pathname === "/admin/login" || pathname === "/family/login";

  let res = NextResponse.next({ request: req });
  let signedIn = false;

  if (isSupabaseConfigured) {
    const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
        },
      },
    });
    // Refreshes the session cookie if needed. Do not put code between client creation and this call.
    const { data } = await supabase.auth.getUser();
    signedIn = !!data.user;
  } else if (area) {
    signedIn = req.cookies.get(DEMO_COOKIES[area])?.value === "1";
  }

  if (area && !isLogin && !signedIn) {
    const url = req.nextUrl.clone();
    url.pathname = `/${area}/login`;
    url.search = `?next=${encodeURIComponent(pathname + req.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  return res;
}

export const config = {
  matcher: ["/admin/:path*", "/family/:path*", "/api/:path*"],
};
